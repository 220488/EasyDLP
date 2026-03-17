import express from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import { exec } from 'child_process';
import { promisify } from 'util';
import path from 'path';
import fs from 'fs/promises';
import { fileURLToPath } from 'url';

const execAsync = promisify(exec);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3001;

app.use(cors());
app.use(bodyParser.json());

// Serve static files from the dist directory in production
const distPath = path.join(__dirname, '..', 'dist');
app.use(express.static(distPath));

const DOWNLOADS_DIR = path.join(process.cwd(), 'downloads');
const HISTORY_FILE = path.join(process.cwd(), 'server', 'download-history.json');

interface DownloadRecord {
  id: string;
  url: string;
  title: string;
  album?: string;
  artist?: string;
  timestamp: string;
  status: 'success' | 'failed';
  filePath?: string;
  error?: string;
}

interface DownloadHistory {
  albums: DownloadRecord[];
}

async function ensureDirectories() {
  try {
    await fs.mkdir(DOWNLOADS_DIR, { recursive: true });
    await fs.mkdir(path.dirname(HISTORY_FILE), { recursive: true });
  } catch (error) {
    console.error('Error creating directories:', error);
  }
}

async function loadHistory(): Promise<DownloadHistory> {
  try {
    const data = await fs.readFile(HISTORY_FILE, 'utf-8');
    return JSON.parse(data);
  } catch {
    return { albums: [] };
  }
}

async function saveHistory(history: DownloadHistory): Promise<void> {
  await fs.writeFile(HISTORY_FILE, JSON.stringify(history, null, 2));
}

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.get('/api/history', async (_req, res) => {
  try {
    const history = await loadHistory();
    res.json(history);
  } catch {
    res.status(500).json({ error: 'Failed to load history' });
  }
});

app.post('/api/download', async (req, res) => {
  const { url } = req.body;

  if (!url) {
    return res.status(400).json({ error: 'URL is required' });
  }

  const downloadId = Date.now().toString();
  const outputTemplate = path.join(DOWNLOADS_DIR, '%(title)s.%(ext)s');

  try {
    const ytDlpCommand = `yt-dlp -x --audio-format mp3 --audio-quality 0 -o "${outputTemplate}" --print-json "${url}"`;

    const { stdout } = await execAsync(ytDlpCommand);

    let metadata: any = {};
    try {
      const jsonLines = stdout.trim().split('\n');
      const lastJsonLine = jsonLines[jsonLines.length - 1];
      metadata = JSON.parse(lastJsonLine);
    } catch {
      console.warn('Could not parse yt-dlp JSON output');
    }

    const record: DownloadRecord = {
      id: downloadId,
      url,
      title: metadata.title || 'Unknown Title',
      album: metadata.album || undefined,
      artist: metadata.artist || metadata.uploader || undefined,
      timestamp: new Date().toISOString(),
      status: 'success',
      filePath: metadata._filename || undefined
    };

    const history = await loadHistory();
    history.albums.unshift(record);
    await saveHistory(history);

    res.json({
      success: true,
      download: record
    });

  } catch (error: any) {
    const errorRecord: DownloadRecord = {
      id: downloadId,
      url,
      title: 'Download Failed',
      timestamp: new Date().toISOString(),
      status: 'failed',
      error: error.message
    };

    const history = await loadHistory();
    history.albums.unshift(errorRecord);
    await saveHistory(history);

    res.status(500).json({
      success: false,
      error: error.message,
      download: errorRecord
    });
  }
});

app.delete('/api/history/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const history = await loadHistory();
    history.albums = history.albums.filter(record => record.id !== id);
    await saveHistory(history);

    res.json({ success: true });
  } catch {
    res.status(500).json({ error: 'Failed to delete record' });
  }
});

// Serve index.html for all other routes (SPA support)
app.get('/*splat', (_req, res) => {
  res.sendFile(path.join(distPath, 'index.html'));
});

async function startServer() {
  await ensureDirectories();

  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`Frontend: http://localhost:${PORT}`);
    console.log(`API: http://localhost:${PORT}/api`);
  });
}

startServer();

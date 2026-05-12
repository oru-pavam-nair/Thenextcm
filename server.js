import express from 'express';
import axios from 'axios';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
const API_BASE = 'https://votekerala-cm.emergent.host/api';
const PORT = process.env.PORT || 5173;

app.use(express.static(path.join(__dirname, 'public')));
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  next();
});

app.get('/api/results', async (req, res) => {
  try {
    const response = await axios.get(`${API_BASE}/results`, { timeout: 8000 });
    res.json(response.data);
  } catch (error) {
    console.error('Error fetching results:', error.message || error);
    res.status(502).json({ error: 'Unable to retrieve live poll results.' });
  }
});

app.get('/api/candidates', async (req, res) => {
  try {
    const response = await axios.get(`${API_BASE}/candidates`, { timeout: 8000 });
    res.json(response.data);
  } catch (error) {
    console.error('Error fetching candidates:', error.message || error);
    res.status(502).json({ error: 'Unable to retrieve candidate metadata.' });
  }
});

app.get('/api/summary', async (req, res) => {
  try {
    const [resultsRes, candidatesRes] = await Promise.all([
      axios.get(`${API_BASE}/results`, { timeout: 8000 }),
      axios.get(`${API_BASE}/candidates`, { timeout: 8000 })
    ]);
    res.json({ results: resultsRes.data, candidates: candidatesRes.data });
  } catch (error) {
    console.error('API summary error:', error.message || error);
    res.status(502).json({ error: 'Unable to retrieve poll summary.' });
  }
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`CM Race Analyzer running at http://localhost:${PORT}`);
});

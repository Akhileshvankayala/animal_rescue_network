const express = require('express');

const router = express.Router();
const HF_WHISPER_URL =
  'https://router.huggingface.co/hf-inference/models/openai/whisper-large-v3-turbo';

router.post(
  '/transcribe',
  express.raw({
    type: ['audio/*', 'application/octet-stream'],
    limit: '15mb',
  }),
  async (req, res) => {
    try {
      const hfToken = process.env.HF_TOKEN;
      if (!hfToken) {
        return res.status(503).json({
          error: 'HF_TOKEN is not configured on the server',
        });
      }

      if (!req.body || !Buffer.isBuffer(req.body) || req.body.length === 0) {
        return res.status(400).json({ error: 'Audio payload is required' });
      }

      const contentType = req.headers['content-type'] || 'audio/webm';

      const hfRes = await fetch(HF_WHISPER_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${hfToken}`,
          'Content-Type': contentType,
        },
        body: req.body,
      });

      const data = await hfRes.json().catch(() => ({}));
      if (!hfRes.ok) {
        return res.status(hfRes.status).json({
          error: data.error || `Hugging Face API error (${hfRes.status})`,
        });
      }

      return res.json({
        text: (data.text || '').trim(),
        model: 'openai/whisper-large-v3-turbo',
      });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }
);

module.exports = router;

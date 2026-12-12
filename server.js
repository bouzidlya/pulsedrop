const express = require('express');
const os = require('os');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;
const TTL_MS = 5 * 60 * 1000; // 5 minutes

app.use(express.json({ limit: '256kb' }));
app.use(express.static('public'));

// Stockage en mémoire uniquement (aucune persistance disque ou BDD)
const drops = new Map();

function generateCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sans O/0/I/1 pour éviter confusion
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars[crypto.randomInt(chars.length)];
  }
  return code;
}

// Nettoyage automatique des codes expirés
setInterval(() => {
  const now = Date.now();
  for (const [code, item] of drops.entries()) {
    if (now > item.expiresAt) {
      drops.delete(code);
    }
  }
}, 30 * 1000);

// Créer un drop éphémère
app.post('/api/drop', (req, res) => {
  const text = typeof req.body.text === 'string' ? req.body.text.trim() : '';
  const burnAfterRead = req.body.burnAfterRead !== false;

  if (!text) {
    return res.status(400).json({ error: 'Le texte ne peut pas etre vide.' });
  }

  let code = generateCode();
  while (drops.has(code)) {
    code = generateCode();
  }

  const expiresAt = Date.now() + TTL_MS;
  drops.set(code, { text, burnAfterRead, expiresAt });

  return res.status(201).json({ code, expiresAt, burnAfterRead });
});

// Récupérer un drop par code
app.get('/api/drop/:code', (req, res) => {
  const code = req.params.code.trim().toUpperCase();
  const item = drops.get(code);

  if (!item || Date.now() > item.expiresAt) {
    drops.delete(code);
    return res.status(404).json({ error: 'Code invalide ou expire.' });
  }

  const payload = { text: item.text, expiresAt: item.expiresAt };

  if (item.burnAfterRead) {
    drops.delete(code);
  }

  return res.json(payload);
});

function getLocalAddresses() {
  const nets = os.networkInterfaces();
  const candidates = [];

  for (const name of Object.keys(nets)) {
    const lowerName = name.toLowerCase();
    const isVirtualName = /virtual|vbox|vmware|wsl|hyper-v|docker|loopback|vethernet/.test(lowerName);

    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal) {
        const isVirtualHostOnly = net.address.startsWith('192.168.56.');
        let score = 10;
        if (/wi-fi|wifi|wlan|ethernet/.test(lowerName)) score += 20;
        if (net.address.startsWith('192.168.1.') || net.address.startsWith('192.168.0.') || net.address.startsWith('10.')) score += 10;
        if (isVirtualName || isVirtualHostOnly) score -= 30;

        candidates.push({ address: net.address, score });
      }
    }
  }

  return candidates
    .sort((a, b) => b.score - a.score)
    .map((c) => c.address);
}
const QRCode = require('qrcode');

app.get('/api/lan-info', async (req, res) => {
  const ips = getLocalAddresses();
  const primaryIp = ips[0] || 'localhost';
  const url = `http://${primaryIp}:${PORT}`;

  try {
    const qrDataUrl = await QRCode.toDataURL(url, { margin: 1, width: 180 });
    res.json({ url, ips, qrDataUrl });
  } catch (err) {
    res.status(500).json({ error: 'Impossible de generer le QR code.' });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  const ips = getLocalAddresses();
  console.log(`PulseDrop actif sur http://localhost:${PORT}`);
  ips.forEach((ip) => {
    console.log(`Acces reseau local (LAN) : http://${ip}:${PORT}`);
  });
});
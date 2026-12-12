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
  const ips = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal) {
        ips.push(net.address);
      }
    }
  }
  return ips;
}

app.listen(PORT, '0.0.0.0', () => {
  const ips = getLocalAddresses();
  console.log(`PulseDrop actif sur http://localhost:${PORT}`);
  ips.forEach((ip) => {
    console.log(`Acces reseau local (LAN) : http://${ip}:${PORT}`);
  });
});
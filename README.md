# PulseDrop

Presse-papiers éphémère sur réseau local (LAN) pour partager instantanément un texte, un lien ou un extrait de code entre un PC et un téléphone — sans compte, sans cloud et sans stockage durable.

## Comment ça marche ?

1. Lance le serveur sur ton PC (`node server.js`).
2. Scanne le QR code affiché (ou ouvre l'adresse IP locale `http://<IP_LAN>:3000`) depuis un appareil connecté au même Wi-Fi.
3. Colle un texte pour obtenir un **code à 4 caractères**, puis saisis ce code sur l'autre appareil pour le récupérer.
4. Le contenu est stocké uniquement en mémoire et s'autodétruit après lecture (ou au bout de 5 minutes).

## Installation & Démarrage

```bash
npm install
node server.js
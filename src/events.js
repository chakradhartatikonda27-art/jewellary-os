'use strict';

const clients = new Set();

function addSseClient(res) {
  clients.add(res);
  res.on('close', () => clients.delete(res));
}

function broadcastEvent(event, payload = {}) {
  const data = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of clients) {
    try {
      res.write(data);
    } catch {
      clients.delete(res);
    }
  }
}

module.exports = { addSseClient, broadcastEvent };

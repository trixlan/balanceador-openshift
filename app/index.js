const express = require('express');
const os = require('os');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 8080;

app.use(express.static(path.join(__dirname, 'public')));

app.get('/info', (req, res) => {
  const podName = process.env.POD_NAME || os.hostname();
  const nodeName = process.env.NODE_NAME || 'unknown';

  // Cierra la conexión TCP tras responder para que cada petición del
  // navegador abra una conexión nueva: el router de OpenShift balancea
  // por conexión, no por petición, así que el keep-alive mantendría
  // todas las peticiones pegadas al mismo pod.
  res.set('Connection', 'close');

  res.json({
    pod: podName,
    node: nodeName,
    message: `Soy el pod "${podName}" corriendo en el nodo "${nodeName}"`
  });
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.listen(PORT, () => {
  console.log(`Servidor escuchando en el puerto ${PORT}`);
});

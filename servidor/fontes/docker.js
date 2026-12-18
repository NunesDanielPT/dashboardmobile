// Lista as stacks (projetos do Docker Compose / Portainer) através do socket do Docker.
// O socket é montado só para leitura: o dashboard nunca mexe nos containers.
import http from 'node:http';

const SOCKET = process.env.DOCKER_SOCKET || '/var/run/docker.sock';

function pedir(caminho) {
  return new Promise((resolve, reject) => {
    const req = http.request({ socketPath: SOCKET, path: caminho, method: 'GET', timeout: 4000 }, (res) => {
      let corpo = '';
      res.on('data', (c) => (corpo += c));
      res.on('end', () => {
        try { resolve(JSON.parse(corpo)); } catch (e) { reject(e); }
      });
    });
    req.on('timeout', () => req.destroy(new Error('O Docker não respondeu')));
    req.on('error', reject);
    req.end();
  });
}

export async function recolher() {
  const containers = await pedir('/containers/json?all=1');
  const stacks = new Map();
  for (const c of containers) {
    const nome = c.Labels?.['com.docker.compose.project'] || '(sem stack)';
    const s = stacks.get(nome) || { nome, total: 0, a_correr: 0 };
    s.total += 1;
    if (c.State === 'running') s.a_correr += 1;
    stacks.set(nome, s);
  }
  return [...stacks.values()].sort((a, b) => a.nome.localeCompare(b.nome));
}

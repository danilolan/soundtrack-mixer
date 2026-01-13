# Soundtrack Mixer

Mixer de vídeos do YouTube para criar soundtracks personalizados.

## Como usar

### Opção 1: Servidor Python (Recomendado)

1. Abra o terminal na pasta do projeto
2. Execute:
   ```bash
   python server.py
   ```
3. Acesse: http://localhost:8000

### Opção 2: Servidor Node.js

1. Instale o http-server:
   ```bash
   npm install -g http-server
   ```
2. Execute:
   ```bash
   http-server -p 8000
   ```
3. Acesse: http://localhost:8000

### Opção 3: VS Code Live Server

1. Instale a extensão "Live Server" no VS Code
2. Clique com botão direito no `index.html`
3. Selecione "Open with Live Server"

**Importante:** Não abra o arquivo diretamente (file://) pois a API do YouTube não funciona corretamente com esse protocolo.


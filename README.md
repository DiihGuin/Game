
# Duelo Z — Arena de Reflexo (MVP)

Projeto demo: frontend HTML/JS + backend Node.js WebSocket (MVP).
Feito para testes locais e deploy rápido.

## Estrutura
```
duelo-z/
  server/      # servidor Node.js (WebSocket)
  client/      # cliente HTML + JS (teste)
  docker-compose.yml
```

## Como testar localmente

### 1) Rodar servidor
```bash
cd server
npm install
npm start
```
Servidor WebSocket rodará em `ws://localhost:8080`.

### 2) Abrir cliente
Abra `client/index.html` no navegador (duas abas ou em dois dispositivos).
No campo "Servidor" coloque `ws://localhost:8080` (ou `ws://<IP_DO_SERVIDOR>:8080` para testar em rede).

Clique **Conectar** em cada cliente e em seguida **Partida rápida** em um dos jogadores para emparelhar.

## Docker (opcional)
Na raiz:
```bash
docker-compose up --build -d
```
Isso irá criar e executar o container do servidor expondo a porta 8080.

## Deploy em serviço (Railway/Render/etc)
Suba a pasta `server` como um projeto Node/Docker. Se a plataforma expuser HTTPS/WSS, atualize o campo "Servidor" do cliente para usar `wss://<SEU-DOMAIN>`.

## Observações importantes
- Este MVP usa estado em memória. Reiniciar o servidor encerra matches em andamento.
- Não há autenticação persistente — adicionar JWT/DB para produção.
- Sistema de recompensa usa apenas Z-Coins hipotéticos; não implemente saques sem compliance legal.
- Anti-cheat é básico (false-starts e thresholds); reforçar para produção.

## Licença
Código de exemplo para testes. Use por sua conta e risco.

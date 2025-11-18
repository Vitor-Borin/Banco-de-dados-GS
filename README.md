# API PathFindr

Backend Node.js/Express para integração com Oracle Database.

## Tecnologias

- Node.js + Express
- OracleDB
- BCrypt

## Instalação

```bash
npm install
```

O driver `oracledb` requer Oracle Instant Client no PATH ou na variável `ORACLE_CLIENT_LIB_DIR`.

## Execução

```bash
npm run dev
# ou
npm start
```

Servidor: `http://localhost:3000`

## Endpoints

| Método | Caminho | Descrição |
|--------|---------|-----------|
| GET | `/api/health` | Verifica conexão com Oracle |
| POST | `/api/auth/register` | Cadastra usuário |
| POST | `/api/auth/login` | Login |
| GET | `/api/plans` | Lista planos |

## Estrutura

```
.
├── config/
│   └── database.js
├── controllers/
│   ├── authController.js
│   └── planController.js
├── routes/
│   └── index.js
├── server.js
└── package.json
```

## Variáveis de Ambiente

Configure no `.env`:

```
DB_USER=
DB_PASSWORD=
DB_CONNECTION_STRING=
SEQ_GLOBAL=SQ_GS2
LOGIN_TIPO=EMAIL
PORT=3000
```



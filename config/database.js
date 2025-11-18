const oracledb = require('oracledb');

if (process.env.ORACLE_CLIENT_LIB_DIR) {
  try {
    oracledb.initOracleClient({ libDir: process.env.ORACLE_CLIENT_LIB_DIR });
  } catch (err) {
    console.warn('Não foi possível carregar o Oracle Client:', err.message);
  }
}

let pool = null;

async function initializePool() {
  try {
    pool = await oracledb.createPool({
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      connectString: process.env.DB_CONNECTION_STRING,
      poolMin: 2,
      poolMax: 10,
      poolIncrement: 1,
      poolTimeout: 60
    });
    console.log('Pool de conexões Oracle criado');
  } catch (err) {
    console.error('Erro ao criar pool de conexões:', err);
    throw err;
  }
}

async function getConnection() {
  try {
    if (!pool) {
      await initializePool();
    }
    return await pool.getConnection();
  } catch (err) {
    console.error('Erro ao obter conexão:', err);
    throw err;
  }
}

async function executeQuery(sql, binds = [], options = {}) {
  let connection;
  try {
    connection = await getConnection();
    
    const defaultOptions = {
      outFormat: oracledb.OUT_FORMAT_OBJECT,
      autoCommit: true,
      ...options
    };

    const result = await connection.execute(sql, binds, defaultOptions);
    return result;
  } catch (err) {
    console.error('Erro ao executar query:', err);
    throw err;
  } finally {
    if (connection) {
      try {
        await connection.close();
      } catch (err) {
        console.error('Erro ao fechar conexão:', err);
      }
    }
  }
}

async function closePool() {
  try {
    if (pool) {
      await pool.close();
    }
  } catch (err) {
    console.error('Erro ao fechar pool:', err);
  }
}
process.on('SIGINT', async () => {
  await closePool();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await closePool();
  process.exit(0);
});

module.exports = {
  initializePool,
  getConnection,
  executeQuery,
  closePool
};


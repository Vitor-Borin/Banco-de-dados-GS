const bcrypt = require('bcryptjs');
const oracledb = require('oracledb');
const { getConnection } = require('../config/database');

const GLOBAL_SEQUENCE = process.env.SEQ_GLOBAL || 'SQ_GS2';
const LOGIN_TIPO = process.env.LOGIN_TIPO || 'EMAIL';

const normalizeEmail = (value = '') => value.trim().toLowerCase();

const parseDate = (value) => {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return parsed;
};

exports.register = async (req, res) => {
  let connection;
  try {
    const {
      nome,
      apelido,
      email,
      dataNascimento,
      genero,
      senha
    } = req.body;

    if (!nome || !email || !senha) {
      return res.status(400).json({
        success: false,
        message: 'Nome, email e senha são obrigatórios'
      });
    }

    connection = await getConnection();
    const normalizedEmail = normalizeEmail(email);

    const existingLogin = await connection.execute(
      `SELECT ID_LOGIN 
         FROM GS2_LOGIN 
        WHERE UPPER(IDENTIFICADOR) = UPPER(:email)
          AND TIPO_LOGIN = :tipoLogin`,
      { email: normalizedEmail, tipoLogin: LOGIN_TIPO },
      { outFormat: oracledb.OUT_FORMAT_OBJECT, autoCommit: false }
    );

    if (existingLogin.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'Email já cadastrado'
      });
    }

    const hashedPassword = await bcrypt.hash(senha, 10);
    const usuarioResult = await connection.execute(
      `
        INSERT INTO GS2_USUARIO (
          ID_USUARIO,
          NOME_USUARIO,
          APELIDO,
          DATA_NASC,
          GENERO_USUARIO,
          CRIADO_EM_USUARIO,
          ATUALIZADO_EM,
          ATIVO_USUARIO
        ) VALUES (
          ${GLOBAL_SEQUENCE}.NEXTVAL,
          :nome,
          :apelido,
          :dataNascimento,
          :genero,
          SYSDATE,
          SYSDATE,
          1
        )
        RETURNING ID_USUARIO INTO :idUsuario
      `,
      {
        nome,
        apelido: apelido || null,
        dataNascimento: parseDate(dataNascimento),
        genero: genero || null,
        idUsuario: {
          dir: oracledb.BIND_OUT,
          type: oracledb.NUMBER
        }
      },
      { autoCommit: false }
    );

    const novoUsuarioId = usuarioResult.outBinds.idUsuario[0];

    const loginResult = await connection.execute(
      `
        INSERT INTO GS2_LOGIN (
          ID_LOGIN,
          TIPO_LOGIN,
          IDENTIFICADOR,
          SENHA_HASH,
          CRIADO_EM_LOGIN,
          ULTIMO_ACESSO_LOGIN,
          ATIVO_LOGIN,
          GS2_USUARIO_ID_USUARIO
        ) VALUES (
          ${GLOBAL_SEQUENCE}.NEXTVAL,
          :tipoLogin,
          :email,
          :senhaHash,
          SYSDATE,
          NULL,
          1,
          :usuarioId
        )
        RETURNING ID_LOGIN INTO :idLogin
      `,
      {
        tipoLogin: LOGIN_TIPO,
        email: normalizedEmail,
        senhaHash: hashedPassword,
        usuarioId: novoUsuarioId,
        idLogin: {
          dir: oracledb.BIND_OUT,
          type: oracledb.NUMBER
        }
      },
      { autoCommit: false }
    );

    await connection.commit();

    return res.status(201).json({
      success: true,
      usuario: {
        id: novoUsuarioId,
        loginId: loginResult.outBinds.idLogin[0],
        nome,
        apelido: apelido || null,
        email: normalizedEmail,
        genero: genero || null,
        dataNascimento: dataNascimento || null
      }
    });
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackErr) {
        console.error('Erro ao fazer rollback:', rollbackErr);
      }
    }
    console.error('Erro ao registrar usuário:', error);
    return res.status(500).json({
      success: false,
      message: 'Erro ao registrar usuário',
      error: error.message
    });
  } finally {
    if (connection) {
      try {
        await connection.close();
      } catch (closeErr) {
        console.error('Erro ao fechar conexão:', closeErr);
      }
    }
  }
};

exports.login = async (req, res) => {
  let connection;
  try {
    const { email, senha } = req.body;

    if (!email || !senha) {
      return res.status(400).json({
        success: false,
        message: 'Email e senha são obrigatórios'
      });
    }

    connection = await getConnection();
    const normalizedEmail = normalizeEmail(email);

    const loginQuery = await connection.execute(
      `
        SELECT 
          l.ID_LOGIN,
          l.SENHA_HASH,
          l.ATIVO_LOGIN,
          l.GS2_USUARIO_ID_USUARIO,
          u.NOME_USUARIO,
          u.APELIDO,
          u.DATA_NASC,
          u.GENERO_USUARIO,
          u.ATIVO_USUARIO
        FROM GS2_LOGIN l
        JOIN GS2_USUARIO u 
          ON u.ID_USUARIO = l.GS2_USUARIO_ID_USUARIO
       WHERE UPPER(l.IDENTIFICADOR) = UPPER(:email)
         AND l.TIPO_LOGIN = :tipoLogin
      `,
      { email: normalizedEmail, tipoLogin: LOGIN_TIPO },
      { outFormat: oracledb.OUT_FORMAT_OBJECT, autoCommit: false }
    );

    if (loginQuery.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Credenciais inválidas'
      });
    }

    const loginRow = loginQuery.rows[0];

    if (Number(loginRow.ATIVO_LOGIN) === 0 || Number(loginRow.ATIVO_USUARIO) === 0) {
      return res.status(403).json({
        success: false,
        message: 'Usuário inativo'
      });
    }

    const senhaConfere = await bcrypt.compare(senha, loginRow.SENHA_HASH);
    if (!senhaConfere) {
      return res.status(401).json({
        success: false,
        message: 'Credenciais inválidas'
      });
    }

    await connection.execute(
      `
        UPDATE GS2_LOGIN
           SET ULTIMO_ACESSO_LOGIN = SYSDATE
         WHERE ID_LOGIN = :loginId
      `,
      { loginId: loginRow.ID_LOGIN },
      { autoCommit: true }
    );

    return res.json({
      success: true,
      usuario: {
        id: loginRow.GS2_USUARIO_ID_USUARIO,
        nome: loginRow.NOME_USUARIO,
        apelido: loginRow.APELIDO,
        genero: loginRow.GENERO_USUARIO,
        dataNascimento: loginRow.DATA_NASC
          ? new Date(loginRow.DATA_NASC).toISOString()
          : null,
        email: normalizedEmail
      },
      login: {
        id: loginRow.ID_LOGIN,
        ultimoAcesso: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('Erro ao realizar login:', error);
    return res.status(500).json({
      success: false,
      message: 'Erro ao realizar login',
      error: error.message
    });
  } finally {
    if (connection) {
      try {
        await connection.close();
      } catch (closeErr) {
        console.error('Erro ao fechar conexão:', closeErr);
      }
    }
  }
};



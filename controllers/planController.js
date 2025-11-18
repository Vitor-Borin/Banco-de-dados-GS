const { executeQuery } = require('../config/database');

exports.listPlans = async (req, res) => {
  const onlyActive = (req.query.onlyActive ?? 'true').toString().toLowerCase() !== 'false';

  try {
    const sql = `
      SELECT 
        ID_ASSINATURA,
        NOME_PLANO,
        DESC_PLANO,
        VALOR_PLANO,
        STATUS_ASSINATURA
      FROM GS2_ASSINATURA
      ${onlyActive ? "WHERE UPPER(STATUS_ASSINATURA) = 'ATIVA'" : ''}
      ORDER BY ID_ASSINATURA ASC
    `;

    const result = await executeQuery(sql);

    return res.json({
      success: true,
      count: result.rows.length,
      data: result.rows.map((row) => ({
        id: row.ID_ASSINATURA,
        nome: row.NOME_PLANO,
        descricao: row.DESC_PLANO,
        valor: row.VALOR_PLANO,
        status: row.STATUS_ASSINATURA
      }))
    });
  } catch (error) {
    console.error('Erro ao buscar planos:', error);
    return res.status(500).json({
      success: false,
      message: 'Erro ao buscar planos de assinatura',
      error: error.message
    });
  }
};


const { DataTypes } = require('sequelize');
const app = require('./src/app');
const sequelize = require('./src/config/database');
const { ShippingMethod } = require('./src/models');
const logger = require('./src/config/logger');
const orderExpirationService = require('./src/services/orderExpirationService');
const cartReminderService = require('./src/services/cartReminderService');
const syncCron = require('./src/cron/syncCron');

const PORT = process.env.PORT || 5000;
let server = null;

async function startServer() {
  try {
    // Authenticate database connection
    await sequelize.authenticate();
    logger.info('Database connection established successfully.');

    // One-time idempotent update for express shipping method name in production
    try {
      const [updatedCount] = await ShippingMethod.update(
        { name: 'Envío a domicilio' },
        { where: { code: 'express', name: 'Envío Express (Lima y Trujillo)' } }
      );
      if (updatedCount > 0) {
        logger.info('ShippingMethod "express" renamed to "Envío a domicilio".');
      }
    } catch (shippingErr) {
      logger.error('Error updating ShippingMethod name on startup:', shippingErr);
    }

    // Idempotent startup migration: ensure addresses table has Peruvian checkout columns
    try {
      const queryInterface = sequelize.getQueryInterface();
      const tableDesc = await queryInterface.describeTable('addresses');
      const columnsToEnsure = [
        { name: 'recipient_document', def: { type: DataTypes.STRING(20), allowNull: true } },
        { name: 'province', def: { type: DataTypes.STRING(100), allowNull: true } },
        { name: 'reference', def: { type: DataTypes.STRING(255), allowNull: true } }
      ];

      for (const col of columnsToEnsure) {
        if (!tableDesc[col.name]) {
          await queryInterface.addColumn('addresses', col.name, col.def);
          logger.info(`Added column "${col.name}" to addresses table.`);
        }
      }
    } catch (addrMigrationErr) {
      logger.error('Error ensuring columns on addresses table:', addrMigrationErr);
    }
  } catch (error) {
    logger.error('Unable to connect to the database, starting in fallback mode:', error);
  }

  server = app.listen(PORT, '0.0.0.0', () => {
    logger.info(`🚀 SUPER Backend API Server running at http://localhost:${PORT}`);
    logger.info(`Healthcheck available at http://localhost:${PORT}/api/health`);

    // Start 4-hour bank transfer reservation and 1-hour MP order expiration service
    orderExpirationService.start();

    // Start abandoned cart email reminder service (checks every hour)
    cartReminderService.start();

    // Start 5-minute catalog sync Cron Job with cuadrado.pe
    syncCron.startCron();
  });
}

function gracefulShutdown(signal, error) {
  if (error) {
    logger.error(`[ProcessExit] Excepción no capturada o rechazo no manejado (${signal}):`, error);
  } else {
    logger.info(`[ProcessExit] Señal recibida (${signal}). Cerrando servidor de forma segura...`);
  }

  // Stop background services
  try {
    orderExpirationService.stop && orderExpirationService.stop();
    cartReminderService.stop && cartReminderService.stop();
  } catch (stopErr) {
    logger.error('[ProcessExit] Error al detener servicios background:', stopErr);
  }

  if (server) {
    server.close(() => {
      logger.info('[ProcessExit] Servidor HTTP cerrado. Sockets liberados.');
      process.exit(error ? 1 : 0);
    });

    // Enforce shutdown after 5 seconds if connections linger
    setTimeout(() => {
      logger.error('[ProcessExit] Apagado forzado por tiempo de espera.');
      process.exit(1);
    }, 5000).unref();
  } else {
    process.exit(error ? 1 : 0);
  }
}

process.on('unhandledRejection', (reason) => gracefulShutdown('unhandledRejection', reason));
process.on('uncaughtException', (error) => gracefulShutdown('uncaughtException', error));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

startServer().catch((err) => gracefulShutdown('startServerFailure', err));

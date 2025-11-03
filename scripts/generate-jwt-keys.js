const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

/**
 * Generador de llaves JWT RSA para el proyecto Valux
 * 
 * Este script genera un par de llaves RSA (privada y pública) de 2048 bits
 * y las formatea para uso en archivos .env
 * 
 * Uso:
 * node scripts/generate-jwt-keys.js
 */

console.log('🔐 Generando llaves JWT RSA...\n');

try {
  // Generar el par de llaves RSA
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048, // Longitud de 2048 bits (recomendado para JWT)
    publicKeyEncoding: {
      type: 'spki',      // SubjectPublicKeyInfo format
      format: 'pem'      // Privacy-Enhanced Mail format
    },
    privateKeyEncoding: {
      type: 'pkcs8',     // Private Key Info format (requerido por JWT)
      format: 'pem'      // Privacy-Enhanced Mail format
    }
  });

  console.log('✅ Llaves generadas exitosamente!\n');

  // Función para escapar caracteres de nueva línea para .env
  function formatForEnv(pemKey) {
    return pemKey.replace(/\n/g, '\\n');
  }

  // Formatear las llaves para uso en .env
  const privateKeyForEnv = formatForEnv(privateKey);
  const publicKeyForEnv = formatForEnv(publicKey);

  // Mostrar las llaves formateadas
  console.log('📋 COPIA ESTAS LLAVES A TU ARCHIVO .env:\n');
  console.log('# JWT Configuration - RSA Keys (Asymmetric)');
  console.log(`JWT_PRIVATE_KEY="${privateKeyForEnv}"`);
  console.log(`JWT_PUBLIC_KEY="${publicKeyForEnv}"`);
  console.log('JWT_ALGORITHM=RS256');
  console.log('JWT_EXPIRES_IN=1h');
  console.log('JWT_ISSUER=valux-api');
  console.log('JWT_AUDIENCE=valux-client\n');

  // Crear directorio de salida si no existe
  const outputDir = path.join(__dirname, '../keys');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  // Guardar las llaves en archivos separados (opcional)
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const privateKeyPath = path.join(outputDir, `jwt-private-${timestamp}.pem`);
  const publicKeyPath = path.join(outputDir, `jwt-public-${timestamp}.pem`);
  const envFormatPath = path.join(outputDir, `jwt-keys-${timestamp}.env`);

  // Escribir archivos PEM
  fs.writeFileSync(privateKeyPath, privateKey);
  fs.writeFileSync(publicKeyPath, publicKey);

  // Escribir archivo con formato .env
  const envContent = `# JWT Configuration - RSA Keys (Asymmetric)
# Generado el: ${new Date().toISOString()}
JWT_PRIVATE_KEY="${privateKeyForEnv}"
JWT_PUBLIC_KEY="${publicKeyForEnv}"
JWT_ALGORITHM=RS256
JWT_EXPIRES_IN=1h
JWT_ISSUER=valux-api
JWT_AUDIENCE=valux-client
`;

  fs.writeFileSync(envFormatPath, envContent);

  console.log('💾 Archivos guardados:');
  console.log(`   - Clave privada: ${privateKeyPath}`);
  console.log(`   - Clave pública: ${publicKeyPath}`);
  console.log(`   - Formato .env: ${envFormatPath}\n`);

  console.log('🔒 IMPORTANTE:');
  console.log('   - Mantén la clave privada SEGURA y NUNCA la compartas');
  console.log('   - La clave pública puede ser compartida');
  console.log('   - Estas llaves son matemáticamente relacionadas');
  console.log('   - Reemplaza las llaves en tu archivo .env con las nuevas generadas\n');

  // Validar que las llaves funcionan
  console.log('🧪 Validando llaves generadas...');
  
  const testData = 'test-data-for-validation';
  
  // Firmar con la clave privada
  const sign = crypto.createSign('RSA-SHA256');
  sign.update(testData);
  const signature = sign.sign(privateKey, 'base64');
  
  // Verificar con la clave pública
  const verify = crypto.createVerify('RSA-SHA256');
  verify.update(testData);
  const isValid = verify.verify(publicKey, signature, 'base64');
  
  if (isValid) {
    console.log('✅ Validación exitosa: Las llaves funcionan correctamente\n');
  } else {
    console.log('❌ Error: Las llaves no funcionan correctamente\n');
    process.exit(1);
  }

  console.log('🎉 ¡Proceso completado exitosamente!');
  console.log('   Puedes usar las llaves generadas en tu aplicación JWT');

} catch (error) {
  console.error('❌ Error al generar las llaves:', error.message);
  process.exit(1);
}

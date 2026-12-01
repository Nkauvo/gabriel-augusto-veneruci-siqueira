const crypto = require('crypto');
const config = require('../config/env');

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;

function getKeyBuffer() {
  const hexKey = config.cpfEncryptionKey.trim();
  if (!/^[0-9a-fA-F]{64}$/.test(hexKey)) {
    throw new Error('CPF_ENCRYPTION_KEY inválida. Deve conter exatamente 64 caracteres hexadecimais (32 bytes).');
  }
  return Buffer.from(hexKey, 'hex');
}

/**
 * Criptografa um CPF utilizando AES-256-GCM com IV aleatório.
 * Formato armazenado: iv:authTag:ciphertext (hex).
 */
function encryptCPF(cpfDigits) {
  const cleanCpf = String(cpfDigits || '').replace(/\D/g, '');
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, getKeyBuffer(), iv);

  let encrypted = cipher.update(cleanCpf, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');

  return `${iv.toString('hex')}:${authTag}:${encrypted}`;
}

/**
 * Descriptografa um CPF armazenado no formato iv:authTag:ciphertext.
 */
function decryptCPF(encryptedValue) {
  if (!encryptedValue || typeof encryptedValue !== 'string') {
    return '';
  }

  const parts = encryptedValue.split(':');
  if (parts.length !== 3) {
    throw new Error('Formato de CPF criptografado inválido.');
  }

  const [ivHex, authTagHex, cipherTextHex] = parts;
  const decipher = crypto.createDecipheriv(
    ALGORITHM,
    getKeyBuffer(),
    Buffer.from(ivHex, 'hex')
  );
  decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));

  let decrypted = decipher.update(cipherTextHex, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

/**
 * Formata e mascara o CPF segundo boas práticas da LGPD (ex: ***.456.789-**),
 * evitando exposição integral desnecessária de dados pessoais sensíveis.
 */
function maskCPF(cpfDigits) {
  const digits = String(cpfDigits || '').replace(/\D/g, '');
  if (digits.length !== 11) {
    return '***.***.***-**';
  }
  return `***.${digits.slice(3, 6)}.${digits.slice(6, 9)}-**`;
}

/**
 * Descriptografa e retorna imediatamente a versão mascarada para exibição segura.
 */
function decryptAndMaskCPF(encryptedValue) {
  try {
    const plainDigits = decryptCPF(encryptedValue);
    return maskCPF(plainDigits);
  } catch {
    return '***.***.***-**';
  }
}

module.exports = {
  encryptCPF,
  decryptCPF,
  maskCPF,
  decryptAndMaskCPF
};

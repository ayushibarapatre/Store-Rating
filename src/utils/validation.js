const nameMin = 20;
const nameMax = 60;

const isValidName = (name) => typeof name === 'string' && name.trim().length >= nameMin && name.trim().length <= nameMax;
const isValidAddress = (addr) => typeof addr === 'string' && addr.length <= 400;

const isValidPassword = (pwd) => {
  if (typeof pwd !== 'string') return false;
  if (pwd.length < 8 || pwd.length > 16) return false;
  // At least one uppercase
  if (!/[A-Z]/.test(pwd)) return false;
  // At least one special character (non-alphanumeric)
  if (!/[^A-Za-z0-9]/.test(pwd)) return false;
  return true;
};

const isValidEmail = (email) => {
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return typeof email === 'string' && re.test(email);
};

module.exports = { isValidName, isValidAddress, isValidPassword, isValidEmail };

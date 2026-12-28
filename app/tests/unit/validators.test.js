const {
  AppError,
  parsePositiveInt,
  parseNonNegativeNumber,
  parseNonNegativeInt,
  requireNonEmptyString,
  validateEmail,
} = require('../../backend/src/utils/validators');

describe('Unit Tests: Input Validators', () => {
  test('parsePositiveInt accepts positive integers and rejects invalid values', () => {
    expect(parsePositiveInt('5', 'id')).toBe(5);
    expect(parsePositiveInt(12, 'id')).toBe(12);
    expect(() => parsePositiveInt(0, 'id')).toThrow(AppError);
    expect(() => parsePositiveInt(-3, 'id')).toThrow('id must be a positive integer');
    expect(() => parsePositiveInt('1.5', 'id')).toThrow(AppError);
    expect(() => parsePositiveInt('abc', 'id')).toThrow(AppError);
  });

  test('parseNonNegativeNumber accepts zero and positive floats, rejects negatives/NaN', () => {
    expect(parseNonNegativeNumber(0, 'price')).toBe(0);
    expect(parseNonNegativeNumber('12500.5', 'price')).toBe(12500.5);
    expect(() => parseNonNegativeNumber(-1, 'price')).toThrow('price must be a non-negative number');
    expect(() => parseNonNegativeNumber('nope', 'price')).toThrow(AppError);
  });

  test('parseNonNegativeInt accepts zero and positive ints, rejects floats/negatives', () => {
    expect(parseNonNegativeInt(0, 'stock')).toBe(0);
    expect(parseNonNegativeInt('40', 'stock')).toBe(40);
    expect(() => parseNonNegativeInt(-2, 'stock')).toThrow(AppError);
    expect(() => parseNonNegativeInt(3.2, 'stock')).toThrow(AppError);
  });

  test('requireNonEmptyString trims valid strings and enforces max length', () => {
    expect(requireNonEmptyString('  NuTech Laptop  ', 'name')).toBe('NuTech Laptop');
    expect(() => requireNonEmptyString('', 'name')).toThrow('name is required');
    expect(() => requireNonEmptyString(123, 'name')).toThrow(AppError);
    expect(() => requireNonEmptyString('abcd', 'name', 3)).toThrow('name must not exceed 3 characters');
  });

  test('validateEmail normalizes lowercase and rejects malformed addresses', () => {
    expect(validateEmail('Admin@NuTech.id')).toBe('admin@nutech.id');
    expect(() => validateEmail('invalid-email')).toThrow('Invalid email format');
    expect(() => validateEmail('missing@domain')).toThrow(AppError);
  });
});

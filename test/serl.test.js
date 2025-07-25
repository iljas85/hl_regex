const EBNFParser = require('../src/hl_regex_parser');

describe('EBNFParser serialize method', () => {
  let parser;

  beforeEach(() => {
    parser = new EBNFParser();
  });

  const testSerialize = (ebnf, expected) => {
    const ast = parser.parse(ebnf);
    const result = parser.serialize(ast);
    // Нормализуем строки для сравнения (удаляем лишние пробелы и переносы)
    expect(result.replace(/\s+/g, ' ').trim()).toEqual(
      expected.replace(/\s+/g, ' ').trim()
    );
  };

  test('should serialize terminal', () => {
    testSerialize('aDigit = "0";', 'aDigit = "0";');
  });

  test('should serialize identifier', () => {
    testSerialize('var = name;', 'var = name;');
  });

  test('should escape quotes in terminals', () => {
    const ast = {
      type: 'production',
      identifier: { type: 'IDENTIFIER', value: 'quote' },
      expression: { type: 'terminal', value: 'say "hello"' }
    };
    const result = parser.serialize(ast);
    expect(result).toBe('quote = "say \\"hello\\"";');
  });

  test('should serialize alternatives', () => {
    testSerialize('bit = "0" | "1";', 'bit = "0" | "1";');
  });

  test('should serialize multiple alternatives', () => {
    testSerialize(
      'fDigit = "0" | "1" | "2" | "3";',
      'fDigit = "0" | "1" | "2" | "3";'
    );
  });

  test('should serialize sequences', () => {
    testSerialize('two_digits = digit digit;', 'two_digits = digit digit;');
  });

  test('should serialize complex sequences', () => {
    testSerialize(
      'expression = term "+" term "-" term;',
      'expression = term "+" term "-" term;'
    );
  });

  test('should serialize repetitions', () => {
    testSerialize('numbers = digit+;', 'numbers = digit+;');
    testSerialize('numbers = digit*;', 'numbers = digit*;');
    testSerialize('maybe_num = digit?;', 'maybe_num = digit?;');
  });

  test('should serialize lazy repetitions', () => {
    testSerialize('numbers = digit+?;', 'numbers = digit+?;');
    testSerialize('numbers = digit*?;', 'numbers = digit*?;');
    testSerialize('maybe_num = digit??;', 'maybe_num = digit??;');
  });

  test('should serialize exact repetitions', () => {
    testSerialize('repeat = digit{3};', 'repeat = digit{3};');
  });

  test('should serialize range repetitions', () => {
    testSerialize('repeat = digit{3,5};', 'repeat = digit{3,5};');
    testSerialize('repeat = digit{3,};', 'repeat = digit{3,};');
  });

  test('should serialize lazy range repetitions', () => {
    testSerialize('repeat = digit{3,5}?;', 'repeat = digit{3,5}?;');
    testSerialize('repeat = digit{3,}?;', 'repeat = digit{3,}?;');
  });

  test('should serialize groups', () => {
    testSerialize('expr = (digit "+")+;', 'expr = (digit "+")+;');
  });

  test('should serialize nested groups', () => {
    testSerialize(
      'expr = ("(" digit+ ")") | ("[" digit+ "]");',
      'expr = ("(" digit+ ")") | ("[" digit+ "]");'
    );
  });

  test('should serialize complex grammar', () => {
    const complexGrammar = `
      expression = term ("+" term | "-" term)*;
      term = factor ("*" factor | "/" factor)*;
      factor = number | "(" expression ")";
      number = decDigit+;
      decDigit = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9";
    `;
    
    testSerialize(complexGrammar, complexGrammar);
  });

  test('should handle multiple productions', () => {
    const multiProduction = `
      bit = "0" | "1";
      number = bit+;
    `;
    
    testSerialize(multiProduction, multiProduction);
  });

  test('should throw on unknown node type', () => {
    expect(() => {
      parser.serialize({ type: 'unknown' });
    }).toThrow('Unknown AST node type: unknown');
  });
});
const EBNFParser = require('../src/hl_regex_parser');

describe('EBNFParser toRegExp method', () => {
  let parser;

  beforeEach(() => {
    parser = new EBNFParser();
  });

  const testSerialize = (ebnf, expected) => {
    const ast = parser.parse(ebnf);
    const result = parser.toRegExp(ast);
    expect(result).toEqual(expected);
  };

  test('должен выдать регулярку "цифра"', () => {
    testSerialize('main = digit;', '\\d');
  });

  test('должен выдать регулярку "любой символ"', () => {
    testSerialize('main = anyNonCr;', '.');
  });

  test('должен выдать регулярку "не цифра"', () => {
    testSerialize('main = nonDigit;', '\\D');
  });

  test('должен выдать регулярку "словесный символ"', () => {
    testSerialize('main = alphaNum;', '\\w');
  });

  test('должен выдать регулярку "не словесный символ"', () => {
    testSerialize('main = nonAlphaNum;', '\\W');
  });

  test('должен выдать регулярку "пробельный символ"', () => {
    testSerialize('main = space;', '\\s');
  });

  test('должен выдать регулярку "не пробельный символ"', () => {
    testSerialize('main = nonSpace;', '\\S');
  });

  test('должен выдать регулярку с экранированными символами', () => {
    testSerialize('main = "\'\\t\\n\\r";', '\'\\t\\n\\r');
  });

  test('должен выдать регулярку "граница слова"', () => {
    testSerialize('main = wordBound;', '\\b');
  });

  test('должен выдать регулярку "не граница слова"', () => {
    testSerialize('main = nonWordBound;', '\\B');
  });

  test('должен выдать регулярку "набор символов"', () => {
    testSerialize('main = "a" | "b" | "c";', '[abc]');
  });

  test('должен выдать регулярку "альтернатива"', () => {
    testSerialize('main = "some" | "other";', '(some|other)');
	 testSerialize('main = "some" | "other" | "3";', '(some|other|3)');
  });

  test('должен выдать регулярку "начало и конец строки"', () => {
    testSerialize('main = lineStart "b" lineEnd;', '^b$');
  });

  /*test('should serialize nested groups', () => {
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
      number = digit+;
      digit = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9";
    `;
    
    testSerialize(complexGrammar, complexGrammar);
  });

  test('should handle multiple productions', () => {
    const multiProduction = `
      digit = "0" | "1";
      number = digit+;
    `;
    
    testSerialize(multiProduction, multiProduction);
  });

  test('should throw on unknown node type', () => {
    expect(() => {
      parser.serialize({ type: 'unknown' });
    }).toThrow('Unknown AST node type: unknown');
  });*/
});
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

  test('должен выбрасывать ошибку при использовании предопределенных идентификаторов', () => {
    expect(() => parser.parse('digit = inRange("0" to "9");')).toThrow('The predefined identifier');
    expect(() => parser.parse('nonDigit = notInRange("0" to "9");')).toThrow('The predefined identifier');
    expect(() => parser.parse('anyNonCr = inRange("0" to "9");')).toThrow('The predefined identifier');
    expect(() => parser.parse('alphaNum = inRange("A" to "Z" | "0" to "9");')).toThrow('The predefined identifier');
    expect(() => parser.parse('nonAlphaNum = notInRange("A" to "Z" | "0" to "9");')).toThrow('The predefined identifier');
    expect(() => parser.parse('space = " " | "\t" | "\n";')).toThrow('The predefined identifier');
    expect(() => parser.parse('nonSpace = inRange("0" to "9");')).toThrow('The predefined identifier');
    expect(() => parser.parse('wordBound = inRange("0" to "9");')).toThrow('The predefined identifier');
    expect(() => parser.parse('nonWordBound = notInRange("0" to "9");')).toThrow('The predefined identifier');
    expect(() => parser.parse('lineStart = inRange("0" to "9");')).toThrow('The predefined identifier');
    expect(() => parser.parse('lineEnd = inRange("0" to "9");')).toThrow('The predefined identifier');

    expect(() => parser.parse('inRange = " " | "\t" | "\n";')).toThrow('The predefined identifier');
    expect(() => parser.parse('notInRange = " " | "\t" | "\n";')).toThrow('The predefined identifier');
    expect(() => parser.parse('to = " " | "\t" | "\n";')).toThrow('The predefined identifier');

    expect(() => parser.parse('ifAhead = inRange("0" to "9");')).toThrow('The predefined identifier');
    expect(() => parser.parse('ifNoAhead = inRange("0" to "9");')).toThrow('The predefined identifier');
    expect(() => parser.parse('ifBehind = inRange("0" to "9");')).toThrow('The predefined identifier');
    expect(() => parser.parse('ifNoBehind = inRange("0" to "9");')).toThrow('The predefined identifier');

    expect(() => parser.parse('group_g12 = inRange("0" to "9");')).toThrow('The predefined identifier');
    expect(() => parser.parse('ref_g12 = inRange("0" to "9");')).toThrow('The predefined identifier');
  });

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

  test('не должен выдать регулярку с экранированными символами', () => {
    expect(() => parser.parse('main = "\'\\t\\n\\r";', '\'\\t\\n\\r')).toThrow('Backslash cannot be used');
  });

  test('должен выдать регулярку "граница слова"', () => {
    testSerialize('main = wordBound;', '\\b');
  });

  test('должен выдать регулярку "не граница слова"', () => {
    testSerialize('main = nonWordBound;', '\\B');
  });

  
  test('должен выдать регулярку "набор символов"', () => {
    testSerialize('main = inRange("a" | "b" | "c");', '[abc]');
  });
  
  test('должен выбрасывать ошибку когда не одиночный символ в регулярке "набор символов"', () => {
    expect(() => parser.parse('main = inRange("ab" | "b" | "c");')).toThrow('Expected character');
  });

  test('должен выбрасывать ошибку когда не альтернатива и не диапазон в регулярке "набор символов" п.1', () => {
    expect(() => parser.parse('main = inRange(inRange("a" to "b") | "c"+);')).toThrow('Expected alternative or interval');
  });

  test('должен выбрасывать ошибку когда не альтернатива и не диапазон в регулярке "набор символов" п.2', () => {
    expect(() => parser.parse('main = inRange(inRange("a" | "b"+) | "c");')).toThrow('Expected alternative or interval');
  });

  test('должен выбрасывать ошибку когда не альтернатива и не диапазон в регулярке "набор символов" п.3', () => {
    expect(() => parser.parse('main = inRange(inRange("a" | inRange("b" to "c")));')).toThrow('Expected alternative or interval');
  });

  test('должен выдать регулярку "набор символов с диапазоном"', () => {
    testSerialize('main = inRange("a" to "c" | "0" | "3");', '[a-c03]');
  });

  test('должен выдать регулярку "не набор символов"', () => {
    testSerialize('main = notInRange("a" | "b" | "c");', '[^abc]');
  });

  test('должен выдать регулярку "набор символов с диапазоном с повторением"', () => {
    testSerialize('main = inRange("a" | "b" to "d")+;', '[ab-d]+');
  });

  test('должен выдать регулярку "альтернатива"', () => {
    testSerialize('main = "some" | "other";', '(some|other)');
    testSerialize('main = "some" | "other" | "3";', '(some|other|3)');
  });

  test('должен выдать регулярку "начало и конец строки"', () => {
    testSerialize('main = lineStart "b" lineEnd;', '^b$');
  });

  test('должен выдать регулярку "любой символ (включая переносы строк)"', () => {
    testSerialize('main = (space | nonSpace);', '(?:\\s|\\S)');
  });

  //TODO позиция ошибки

  test('должен выдать регулярку "повторение 0 или более раз"', () => {
    testSerialize('main = "b"*;', 'b*');
  });

  test('должен выдать регулярку "повторение 1 или более раз"', () => {
    testSerialize('main = ("b" | space)+;', '(?:b|\\s)+');
  });

  test('должен выдать регулярку "повторение 0 или 1 раз"', () => {
    testSerialize('main = ("b" | space)?;', '(?:b|\\s)?');
  });

  test('должен выдать регулярку "повторение ровно n раз"', () => {
    testSerialize('main = ("b" | space){3};', '(?:b|\\s){3}');
  });

  test('должен выдать регулярку "повторение n или более раз"', () => {
    testSerialize('main = ("b" | space){3,};', '(?:b|\\s){3,}');
  });

  test('должен выдать регулярку "повторение от n до m раз"', () => {
    testSerialize('main = ("b" | space) {3, 345};', '(?:b|\\s){3,345}');
  });


  test('должен выдать регулярку "ленивое повторение 0 или более раз"', () => {
    testSerialize('main = "b"*?;', 'b*?');
  });

  test('должен выдать регулярку "ленивое повторение 1 или более раз"', () => {
    testSerialize('main = ("b" | space)+?;', '(?:b|\\s)+?');
  });

  test('должен выдать регулярку "ленивое повторение 0 или 1 раз"', () => {
    testSerialize('main = ("b" | space)??;', '(?:b|\\s)??');
  });

  test('должен выдать регулярку "ленивое повторение ровно n раз"', () => {
    testSerialize('main = ("b" | space){3}?;', '(?:b|\\s){3}?');
  });

  test('должен выдать регулярку "ленивое повторение n или более раз"', () => {
    testSerialize('main = ("b" | space){3,}?;', '(?:b|\\s){3,}?');
  });

  test('должен выдать регулярку "ленивое повторение от n до m раз"', () => {
    testSerialize('main = ("b" | space) {3, 345}?;', '(?:b|\\s){3,345}?');
  });


  test('должен выбрасывать ошибку когда нет правила main', () => {
    expect(() => parser.toRegExp(parser.parse('other = inRange("a" | "b" to "c");'))).toThrow('Production "main" not found');
  });

  test('должен выбрасывать ошибку когда есть цикл', () => {
    const reg = `
      main = lineStart other lineEnd;
      other = inRange("a" | "b" to "c") | main;
      `;
    expect(() => parser.toRegExp(parser.parse(reg))).toThrow('Production cycles is not allowed');
  });


  test('должен выдать регулярку "именованная группа"', () => {
    testSerialize('main = group_some("name" | space);', '(?<some>name|\\s)');
  });
  test('должен выдать регулярку "ссылка на именованную группу"', () => {
    testSerialize('main = wordBound group_word(alphaNum+) space+ ref_word wordBound;', '\\b(?<word>\\w+)\\s+\\k<word>\\b');
  });
  

  test('должен выдать регулярку "положительный lookahead', () => {
    testSerialize('main = lineStart ifAhead(anyNonCr* digit) ifAhead(anyNonCr* inRange("A" to "Z")) anyNonCr{8,} lineEnd;', '^(?=.*\\d)(?=.*[A-Z]).{8,}$');
  });
  test('должен выдать регулярку "отрицательный lookahead', () => {
    testSerialize('main = "JavaScript" ifNoAhead("Framework");', 'JavaScript(?!Framework)');
  });
  test('должен выдать регулярку "положительный lookbehind', () => {
    testSerialize('main = ifBehind("$") digit+;', '(?<=\\$)\\d+');
  });
  test('должен выдать регулярку "отрицательный lookbehind', () => {
    testSerialize('main = ifNoBehind("$") digit+;', '(?<!\\$)\\d+');
  });

  test('должен выдать регулярку "email', () => {
    let reg = 
      'QTEXT = notInRange("\\x0d" | "\\x22" | "\\x5c" | "\\x80" to "\\xff"); \n' +
      'DTEXT = notInRange("\\x0d" | "[" | "\\x5c" | "]" | "\\x80" to "\\xff"); \n' +
      'ATOM = (notInRange("\\x00" to "\\x20" | "\\x22" | "(" | ")" | "," | "." | ":" | ";" | "<" | ">" | "@" | "[" | "\\x5c" | "]" | "\\x7f" to "\\xff"))+; \n' +
      'QUOTED_PAIR = "\\x5c" inRange("\\x00" to "\\x7f"); (* \\x5c is \ *) \n' +
      'DOMAIN_LITERAL = "[" (DTEXT | QUOTED_PAIR)* "]"; (* \\x5b is [, \\x5d is ] *) \n' +
      'QUOTED_STRING  = "\\x22" (QTEXT | QUOTED_PAIR)* "\\x22"; (* \\x22 is " *) \n' +
      'DOMAIN_REF = ATOM; \n' +
      'SUB_DOMAIN = (DOMAIN_REF | DOMAIN_LITERAL); \n' +
      'WORD = (ATOM | QUOTED_STRING); \n' +
      'DOMAIN = SUB_DOMAIN ("." SUB_DOMAIN)*; (* \\x2e is . *) \n' +
      'LOCAL_PART = WORD ("." WORD)*; \n' +
      'SPEC = LOCAL_PART "@" DOMAIN; \n' +
      'PATTERN = SPEC; \n' +
      'main = lineStart SPEC lineEnd;';
    const result = parser.toRegExp(parser.parse(reg));
    expect(result.length > 0).toEqual(true);
  });
});
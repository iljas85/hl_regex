const EBNFParser = require('../src/hl_regex_parser'); 

describe('EBNFParser', () => {
  let parser;

  beforeEach(() => {
    parser = new EBNFParser();
  });

  describe('Токенизация', () => {
    test('должна разбирать терминалы', () => {
      const tokens = parser.tokenize('"hello" \'world\'');
      expect(tokens).toEqual([
        { type: 'TERMINAL', value: '"hello"' },
        { type: 'TERMINAL', value: "'world'" }
      ]);
    });

    test('должна разбирать идентификаторы', () => {
      const tokens = parser.tokenize('abc _def123');
      expect(tokens).toEqual([
        { type: 'IDENTIFIER', value: 'abc' },
        { type: 'IDENTIFIER', value: '_def123' }
      ]);
    });

    test('должна игнорировать комментарии', () => {
      const tokens = parser.tokenize('(* comment *) abc');
      expect(tokens).toEqual([
        { type: 'IDENTIFIER', value: 'abc' }
      ]);
    });

    test('должна разбирать операторы', () => {
      const tokens = parser.tokenize('| * + ? { } , ( ) ~');
      expect(tokens).toEqual([
        { type: 'PIPE', value: '|' },
        { type: 'STAR', value: '*' },
        { type: 'PLUS', value: '+' },
        { type: 'QUESTION', value: '?' },
        { type: 'LBRACE', value: '{' },
        { type: 'RBRACE', value: '}' },
        { type: 'COMMA', value: ',' },
        { type: 'LPAREN', value: '(' },
        { type: 'RPAREN', value: ')' },
		{ type: 'TILDE', value: '~' }
      ]);
    });

    test('должна разбирать ленивые операторы', () => {
      const tokens = parser.tokenize('*? +? ??');
      expect(tokens).toEqual([
        { type: 'STAR', value: '*?' },
        { type: 'PLUS', value: '+?' },
        { type: 'QUESTION', value: '??' }
      ]);
    });
  });

  describe('Парсинг', () => {
    test('должен разбирать простое правило', () => {
      const ast = parser.parse('digit = "0";');
      expect(ast).toEqual({
        type: 'grammar',
        productions: [{
          type: 'production',
          identifier: { type: 'IDENTIFIER', value: 'digit' },
          expression: { type: 'terminal', value: '0' }
        }]
      });
    });

    test('должен разбирать альтернативы', () => {
      const ast = parser.parse('digit = "0" | "1";');
      expect(ast).toEqual({
        type: 'grammar',
        productions: [{
          type: 'production',
          identifier: { type: 'IDENTIFIER', value: 'digit' },
          expression: {
            type: 'alternative',
            left: { type: 'terminal', value: '0' },
            right: { type: 'terminal', value: '1' }
          }
        }]
      });
    });

    test('должен разбирать последовательности', () => {
      const ast = parser.parse('two_digits = digit digit;');
      expect(ast).toEqual({
        type: 'grammar',
        productions: [{
          type: 'production',
          identifier: { type: 'IDENTIFIER', value: 'two_digits' },
          expression: {
            type: 'sequence',
            left: { type: 'identifier', value: 'digit' },
            right: { type: 'identifier', value: 'digit' }
          }
        }]
      });
    });

    test('должен разбирать повторения', () => {
      const ast = parser.parse('number = digit+;');
      expect(ast).toEqual({
        type: 'grammar',
        productions: [{
          type: 'production',
          identifier: { type: 'IDENTIFIER', value: 'number' },
          expression: {
            type: 'repetition',
            operator: '+',
            expression: { type: 'identifier', value: 'digit' }
          }
        }]
      });
    });

    test('должен разбирать группировку', () => {
      const ast = parser.parse('expr = (digit | letter)+;');
      expect(ast).toEqual({
        type: 'grammar',
        productions: [{
          type: 'production',
          identifier: { type: 'IDENTIFIER', value: 'expr' },
          expression: {
            type: 'repetition',
            operator: '+',
            expression: {
              type: 'group',
              expression: {
                type: 'alternative',
                left: { type: 'identifier', value: 'digit' },
                right: { type: 'identifier', value: 'letter' }
              }
            }
          }
        }]
      });
    });

    test('должен разбирать сложные выражения', () => {
      const ast = parser.parse(`
        expression = term ("+" term | "-" term)*;
        term = factor ("*" factor | "/" factor)*;
        factor = number | "(" expression ")";
      `);
      
      expect(ast.type).toBe('grammar');
      expect(ast.productions.length).toBe(3);
      expect(ast.productions[0].identifier.value).toBe('expression');
      expect(ast.productions[1].identifier.value).toBe('term');
      expect(ast.productions[2].identifier.value).toBe('factor');
    });

    test('должен разбирать повторения с количеством ровно', () => {
      const ast = parser.parse('repeat = digit{35};');
      expect(ast).toEqual({
        type: 'grammar',
        productions: [{
          type: 'production',
          identifier: { type: 'IDENTIFIER', value: 'repeat' },
          expression: {
            type: 'repetition',
            operator: '{35}',
            min: '35',
            max: '35',
            expression: { type: 'identifier', value: 'digit' }
          }
        }]
      });
    });
	
	test('должен разбирать повторения с количеством ровно или более', () => {
      const ast = parser.parse('repeat = digit{7,};');
      expect(ast).toEqual({
        type: 'grammar',
        productions: [{
          type: 'production',
          identifier: { type: 'IDENTIFIER', value: 'repeat' },
          expression: {
            type: 'repetition',
            operator: '{7,}',
            min: '7',
            max: null,
            expression: { type: 'identifier', value: 'digit' }
          }
        }]
      });
    });
	
	test('должен разбирать повторения с количеством от и до', () => {
      const ast = parser.parse('repeat = digit{3,5};');
      expect(ast).toEqual({
        type: 'grammar',
        productions: [{
          type: 'production',
          identifier: { type: 'IDENTIFIER', value: 'repeat' },
          expression: {
            type: 'repetition',
            operator: '{3,5}',
            min: '3',
            max: '5',
            expression: { type: 'identifier', value: 'digit' }
          }
        }]
      });
    });
	
    test('должен разбирать ленивые повторения с количеством ровно', () => {
      const ast = parser.parse('repeat = digit{35}?;');
      expect(ast).toEqual({
        type: 'grammar',
        productions: [{
          type: 'production',
          identifier: { type: 'IDENTIFIER', value: 'repeat' },
          expression: {
            type: 'repetition',
            operator: '{35}?',
            min: '35',
            max: '35',
            expression: { type: 'identifier', value: 'digit' }
          }
        }]
      });
    });
	
	test('должен разбирать ленивые повторения с количеством ровно или более', () => {
      const ast = parser.parse('repeat = digit{7,}?;');
      expect(ast).toEqual({
        type: 'grammar',
        productions: [{
          type: 'production',
          identifier: { type: 'IDENTIFIER', value: 'repeat' },
          expression: {
            type: 'repetition',
            operator: '{7,}?',
            min: '7',
            max: null,
            expression: { type: 'identifier', value: 'digit' }
          }
        }]
      });
    });
	
	test('должен разбирать ленивые повторения с количеством от и до', () => {
      const ast = parser.parse('repeat = digit{3,5}?;');
      expect(ast).toEqual({
        type: 'grammar',
        productions: [{
          type: 'production',
          identifier: { type: 'IDENTIFIER', value: 'repeat' },
          expression: {
            type: 'repetition',
            operator: '{3,5}?',
            min: '3',
            max: '5',
            expression: { type: 'identifier', value: 'digit' }
          }
        }]
      });
    });

    test('должен обрабатывать ленивые квантификаторы', () => {
      const ast = parser.parse('lazy = digit*? | word+?;');
      expect(ast).toEqual({
        type: 'grammar',
        productions: [{
          type: 'production',
          identifier: { type: 'IDENTIFIER', value: 'lazy' },
          expression: {
            type: 'alternative',
            left: {
              type: 'repetition',
              operator: '*?',
              expression: { type: 'identifier', value: 'digit' }
            },
            right: {
              type: 'repetition',
              operator: '+?',
              expression: { type: 'identifier', value: 'word' }
            }
          }
        }]
      });
    });
  });

  describe('Обработка ошибок', () => {
    test('должен выбрасывать ошибку при неожиданном символе', () => {
      expect(() => parser.tokenize('digit = @;')).toThrow('Unexpected character');
    });

    test('должен выбрасывать ошибку при незакрытой строке', () => {
      expect(() => parser.tokenize('digit = "0;')).toThrow('Unexpected character');
    });

    test('должен выбрасывать ошибку при отсутствии = в правиле', () => {
      expect(() => parser.parse('digit "0";')).toThrow('Expected EQUALS');
    });

    test('должен выбрасывать ошибку при отсутствии ; в правиле', () => {
      expect(() => parser.parse('digit = "0"')).toThrow('Expected SEMICOLON');
    });

    test('должен выбрасывать ошибку при незакрытой группе', () => {
      expect(() => parser.parse('expr = (digit;')).toThrow('Expected RPAREN');
    });

    test('должен выбрасывать ошибку при неверном формате повторения', () => {
      expect(() => parser.parse('repeat = digit{3,};')).not.toThrow();
      expect(() => parser.parse('repeat = digit{3,5};')).not.toThrow();
      expect(() => parser.parse('repeat = digit{3};')).not.toThrow();
      expect(() => parser.parse('repeat = digit{3,5,7};')).toThrow();
    });
  });
});
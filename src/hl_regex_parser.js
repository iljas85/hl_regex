class EBNFParser {
  constructor() {
    this.initGrammar();
  }

  initGrammar() {
    this.tokenTypes = {
      WHITESPACE: { regex: /\s+/, ignore: true },
      COMMENT: { regex: /\(\*[\s\S]*?\*\)/, ignore: true },
      TERMINAL: { regex: /"[^"]*"|'[^']*'/ },
      IDENTIFIER: { regex: /[a-zA-Z_][a-zA-Z0-9_]*/ },
      EQUALS: { regex: /=/ },
      SEMICOLON: { regex: /;/ },
      PIPE: { regex: /\|/ },
      QUESTION: { regex: /\?\??/ },
      STAR: { regex: /\*\??/ },
      PLUS: { regex: /\+\??/ },
      LBRACE: { regex: /{/ },
      RBRACE: { regex: /}\??/ },
      COMMA: { regex: /,/ },
      LPAREN: { regex: /\(/ },
      RPAREN: { regex: /\)/ },
      NUMBER: { regex: /\d+/ },
    };
  }

  tokenize(input) {
    let tokens = [];
    let pos = 0;

    while (pos < input.length) {
      let matched = false;

      for (const [type, { regex, ignore }] of Object.entries(this.tokenTypes)) {
        const match = input.slice(pos).match(regex);
        if (match && match.index === 0) {
          if (!ignore) {
            tokens.push({ type, value: match[0] });
          }
          if (type === 'TERMINAL') {
            this.validateTerminal(tokens[tokens.length - 1].value.slice(1, -1), pos, input);
          }
          pos += match[0].length;
          matched = true;
          break;
        }
      }

      if (!matched) {
        throw new Error(`Unexpected character at position ${pos}: '${input[pos]}'`);
      }
    }

    return tokens;
  }

  validateTerminal(value, pos, input) {
    let bsPos = -1;
    while ((bsPos = value.indexOf('\\', bsPos + 1)) !== -1) {
      if (// check \xXX
        !(value.length >= bsPos + 1 + 3 &&
        value[bsPos + 1] == 'x' && value.substring(bsPos + 1, bsPos + 4).match(/^x[0-9a-fA-F]{2}/) !== null) &&
        // check \uXXXX
        !(value.length >= bsPos + 1 + 5 &&
        value[bsPos + 1] == 'u' && value.substring(bsPos + 1, bsPos + 4).match(/^u[0-9a-fA-F]{4}/) !== null)
      ) {
        throw new Error(`Backslash cannot be used in terminal. Near ${pos}: '${value}'`);
      }
    }
  }

  /**
   * Парсит строку EBNF в AST 
   * @param {string} Строка в формате EBNF
   * @returns {object} ast - Абстрактное синтаксическое дерево
   */
  parse(input) {
    this.tokens = this.tokenize(input);
    this.current = 0;
    return this.parseGrammar();
  }

  parseGrammar() {
    const productions = [];
    while (this.current < this.tokens.length) {
      productions.push(this.parseProduction());
    }
    return { type: 'grammar', productions };
  }

  parseProduction() {
    const identifier = this.consume('IDENTIFIER');
    this.consume('EQUALS');
    const expression = this.parseExpression();
    this.consume('SEMICOLON');
    this.validateProduction(identifier);
    return { type: 'production', identifier, expression };
  }

  validateProduction(identifier) {
    if (identifier.value === 'anyNonCr' || 
      identifier.value === 'digit' || identifier.value === 'nonDigit' ||
      identifier.value === 'alphaNum' || identifier.value === 'nonAlphaNum' ||
      identifier.value === 'space' || identifier.value === 'nonSpace' ||
      identifier.value === 'wordBound' || identifier.value === 'nonWordBound' ||
      identifier.value === 'lineStart' || identifier.value === 'lineEnd' ||
      identifier.value === 'inRange' || identifier.value === 'notInRange' || identifier.value === 'to' ||
      identifier.value === 'ifAhead' || identifier.value === 'ifNoAhead' ||
      identifier.value === 'ifBehind' || identifier.value === 'ifNoBehind' ||
      identifier.value === 'tab' || identifier.value === 'newLine' || identifier.value === 'cr' || identifier.value === 'backslash' ||
      identifier.value.startsWith('group_') || identifier.value.startsWith('ref_')
    ) {
      throw new Error(`The predefined identifier ${identifier.value} cannot be used as a name of production`);
    }
  }

  parseExpression() {
    let left = this.parseSequence();
    
    while (this.match('PIPE')) {
      this.advance();
      const right = this.parseSequence();
      left = { type: 'alternative', left, right };
    }
    
    return left;
  }

  parseSequence() {
    let left = this.parseTerm();
    
    while (this.peek() !== undefined &&
           this.peek().type !== 'PIPE' && 
           this.peek().type !== 'SEMICOLON' && 
           this.peek().type !== 'RPAREN' && 
           this.peek().type !== 'RBRACE'
    ) {
      const right = this.parseTerm();
      left = { type: 'sequence', left, right };
    }
    
    return left;
  }

  parseTerm() {
    let expr = this.parseFactor();
    
    if (expr.type === 'identifier' && expr.value === 'inRange') {
      this.consume("LPAREN");
      const subExpr = this.parseExpression();
      this.consume('RPAREN');
      this.validateInRange(expr.value, subExpr);
      expr = { type: 'range', expression: { type: 'group', expression: subExpr } };
    }
    else if (expr.type === 'identifier' && expr.value === 'notInRange') {
      this.consume("LPAREN");
      const subExpr = this.parseExpression();
      this.consume('RPAREN');
      this.validateInRange(expr.value, subExpr);
      expr = { type: 'notrange', expression: { type: 'group', expression: subExpr } };
    }

    const token = this.peek();
    if (token === undefined) {
      return expr;
    }

    if (token.type === 'QUESTION' || token.type === 'STAR' || token.type === 'PLUS') {
      this.advance();
      return { type: 'repetition', operator: token.value, expression: expr };
    }
    
    if (token.type === 'LBRACE') {
      this.advance();
      const min = this.consume('NUMBER').value;
      
      if (this.match('COMMA')) {
        this.advance();
        if (this.match('RBRACE')) {
          const rb = this.consume('RBRACE').value;
          return { type: 'repetition', operator: '{' + min + ',' + rb, min: min, max: null, expression: expr };
        } else {
          const max = this.consume('NUMBER').value;
          const rb = this.consume('RBRACE').value;
          return { type: 'repetition', operator: '{' + min + ',' + max + rb, min: min, max: max, expression: expr };
        }
      } else {
        const rb = this.consume('RBRACE').value;
        return { type: 'repetition', operator: '{' + min + rb, min: min,  max: min, expression: expr };
      }
    }

    if (expr.type === 'terminal' && token.type === 'IDENTIFIER' && token.value === 'to') {
      this.advance();
      const rightExpr = this.parseFactor();
      if (rightExpr.type !== 'terminal') {
        throw new Error(`Expected terminal, got ${rightExpr.type}`);
      }
      return { type: 'interval', left: expr, right: rightExpr };
    }

    if (expr.type === 'identifier' && expr.value.startsWith('group_')) {
      this.consume("LPAREN");
      const subExpr = this.parseExpression();
      this.consume('RPAREN');
      return { type: 'group', name: expr.value.substring('group_'.length), expression: subExpr };
    }

    if (expr.type === 'identifier' && 
      (expr.value === 'ifAhead' || expr.value === 'ifNoAhead' || expr.value === 'ifBehind' || expr.value === 'ifNoBehind')
    ) {
      this.consume("LPAREN");
      const subExpr = this.parseExpression();
      this.consume('RPAREN');
      return { type: expr.value, expression: { type: 'group', expression: subExpr } };
    }
    
    return expr;
  }

  validateInRange(inRange, expr) {
    if (expr.type === 'alternative') {
      this.validateInRange(inRange, expr.left);
      this.validateInRange(inRange, expr.right);
    } else if (expr.type === 'interval') {
      this.validateInRangeTerminal(inRange, expr.left);
      this.validateInRangeTerminal(inRange, expr.right);
    } else if (expr.type === 'terminal') {
      this.validateInRangeTerminal(inRange, expr);
    } else {
      throw new Error(`Expected alternative or interval inside ${inRange}, got ${expr.type}`);
    }
  }

  validateInRangeTerminal(inRange, expr) {
    if (expr.type === 'terminal') {
      if (expr.value === null || expr.value === undefined || 
        !(expr.value.length === 1 || expr.value.match(/^\\x[0-9a-fA-F]{2}$/) || expr.value.match(/^\\u[0-9a-fA-F]{4}$/))
      ) {
        throw new Error(`Expected character inside ${inRange}, got "${expr.value}"`);
      }
    } else {
      throw new Error(`Expected terminal inside ${inRange}, got ${expr.type}`);
    }
  }

  parseFactor() {
    if (this.match('LPAREN')) {
      this.advance();
      const expr = this.parseExpression();
      this.consume('RPAREN');
      return { type: 'group', expression: expr };
    }
    
    if (this.match('TERMINAL')) {
      const token = this.advance();
      return { type: 'terminal', value: token.value.slice(1, -1) };
    }
    
    if (this.match('IDENTIFIER')) {
      const token = this.advance();
      return { type: 'identifier', value: token.value };
    }
    
    throw new Error(`Unexpected token: ${this.peek().type}`);
  }

  match(type) {
    if (this.peek() === undefined) {
      return false;
    }
    return this.peek().type === type;
  }

  peek() {
    return this.tokens[this.current];
  }

  advance() {
    if (this.current < this.tokens.length) {
      return this.tokens[this.current++];
    }
    throw new Error('Unexpected end of input');
  }

  consume(type) {
    if (this.match(type)) {
      return this.advance();
    }
    throw new Error(`Expected ${type}, got ${this.peek()?.type}`);
  }
  
  /**
   * Сериализует AST обратно в строку EBNF
   * @param {object} ast - Абстрактное синтаксическое дерево
   * @returns {string} Строка в формате EBNF
   */
  serialize(ast) {
    if (!ast || typeof ast !== 'object') {
      return '';
    }

    if (ast.type === 'grammar') {
      return ast.productions.map(p => this.serialize(p)).join('\n');
    }

    if (ast.type === 'production') {
      return `${ast.identifier.value} = ${this.serialize(ast.expression)};`;
    }

    if (ast.type === 'alternative') {
      return `${this.serialize(ast.left)} | ${this.serialize(ast.right)}`;
    }

    if (ast.type === 'sequence') {
      return `${this.serialize(ast.left)} ${this.serialize(ast.right)}`;
    }

    if (ast.type === 'repetition') {
      const expr = this.serialize(ast.expression);
      if (ast.operator === '?') return `${expr}?`;
      if (ast.operator === '??') return `${expr}??`;
      if (ast.operator === '*') return `${expr}*`;
      if (ast.operator === '*?') return `${expr}*?`;
      if (ast.operator === '+') return `${expr}+`;
      if (ast.operator === '+?') return `${expr}+?`;
      if (ast.operator.startsWith('{')) return `${expr}${ast.operator}`;
      return `${expr} ${ast.operator}`;
    }

    if (ast.type === 'group') {
      return `(${this.serialize(ast.expression)})`;
    }

    if (ast.type === 'terminal') {
      // Используем двойные кавычки, экранируя внутренние кавычки
      const escaped = ast.value.replace(/"/g, '\\"');
      return `"${escaped}"`;
    }

    if (ast.type === 'identifier') {
      return ast.value;
    }

    throw new Error(`Unknown AST node type: ${ast.type}`);
  }

 /**
   * Сериализует AST в строку RegExp
   * @param {object} ast - Абстрактное синтаксическое дерево
   * @returns {string} Строка в формате RegExp
   */
  toRegExp(ast) {
    if (!ast || typeof ast !== 'object') {
      return '';
    }

    if (ast.type === 'grammar') {
      this.astRoot = ast;
      const main = ast.productions.find(item => item.type === 'production' && item.identifier.value === 'main');
      if (main === undefined) {
        throw new Error('Production "main" not found');
      }
      this.productions = [];
      return this.toRegExp2(main, 'grammar');
    }

    throw new Error(`Expected AST node type: grammar but was: ${ast.type}`);
  }

  toRegExp2(ast, parentType) {
    if (ast.type === 'production') {
      if (this.productions.find(item => item === ast.identifier.value) !== undefined) {
        throw new Error(`Production cycles is not allowed: ${ast.identifier.value}`);
      }
      this.productions.push(ast.identifier.value);
      const result = `${this.toRegExp2(ast.expression)}`;
      this.productions.pop();
      return result;
    }

    if (ast.type === 'alternative') {
      if (parentType === 'alternative' || parentType === 'group') {
        return `${this.toRegExp2(ast.left, 'alternative')}|${this.toRegExp2(ast.right, 'alternative')}`;
      } else if (parentType == 'range') {
        return `${this.toRegExp2(ast.left, 'range')}${this.toRegExp2(ast.right, 'range')}`;
      } else {
        return `(${this.toRegExp2(ast.left, 'alternative')}|${this.toRegExp2(ast.right, 'alternative')})`;
      }
    }

    if (ast.type === 'sequence') {
      return `${this.toRegExp2(ast.left)}${this.toRegExp2(ast.right)}`;
    }

    if (ast.type === 'repetition') {
      const expr = this.toRegExp2(ast.expression);
      if (ast.operator === '?') return `${expr}?`;
      if (ast.operator === '??') return `${expr}??`;
      if (ast.operator === '*') return `${expr}*`;
      if (ast.operator === '*?') return `${expr}*?`;
      if (ast.operator === '+') return `${expr}+`;
      if (ast.operator === '+?') return `${expr}+?`;
      if (ast.operator.startsWith('{')) return `${expr}${ast.operator}`;
      return `${expr} ${ast.operator}`;
    }

    if (ast.type === 'ifAhead' || ast.type === 'ifNoAhead' || ast.type === 'ifBehind' || ast.type === 'ifNoBehind') {
        return this.toRegExp2(ast.expression, ast.type);
    }

    if (ast.type === 'group') {
      if (parentType === 'range') {
        return `${this.toRegExp2(ast.expression, 'range')}`;
      } else if (parentType === 'ifAhead') {
        return `(?=${this.toRegExp2(ast.expression, 'group')})`;
      } else if (parentType === 'ifNoAhead') {
        return `(?!${this.toRegExp2(ast.expression, 'group')})`;
      } else if (parentType === 'ifBehind') {
        return `(?<=${this.toRegExp2(ast.expression, 'group')})`;
      } else if (parentType === 'ifNoBehind') {
        return `(?<!${this.toRegExp2(ast.expression, 'group')})`;
      } else {
        if (ast.name === undefined) {
          return `(?:${this.toRegExp2(ast.expression, 'group')})`;
        } else {
          return `(?<${ast.name}>${this.toRegExp2(ast.expression, 'group')})`;
        }
      }
    }

    if (ast.type === 'range') {
      return `[${this.toRegExp2(ast.expression, 'range')}]`;
    }
    if (ast.type === 'notrange') {
      return `[^${this.toRegExp2(ast.expression, 'range')}]`;
    }
    if (ast.type === 'interval') {
      return `${this.toRegExp2(ast.left, 'interval')}-${this.toRegExp2(ast.right, 'interval')}`;
    }

    if (ast.type === 'terminal') {
      // Используем двойные кавычки, экранируя внутренние кавычки
      let escaped = ast.value.replace(/"/g, '\\"');
      escaped = escaped.replace(/\$/g, '\\$');
      return escaped;
    }

    if (ast.type === 'identifier') {
      if (ast.value === 'digit') {
        return '\\d';
      } else if (ast.value === 'anyNonCr') {
        return '.';
      } else if (ast.value === 'nonDigit') {
        return '\\D';
      } else if (ast.value === 'alphaNum') {
        return '\\w';
      } else if (ast.value === 'nonAlphaNum') {
        return '\\W';
      } else if (ast.value === 'space') {
        return '\\s';
      } else if (ast.value === 'nonSpace') {
        return '\\S';
      } else if (ast.value === 'wordBound') {
        return '\\b';
      } else if (ast.value === 'nonWordBound') {
        return '\\B';
      } else if (ast.value === 'lineStart') {
        return '^';
      } else if (ast.value === 'lineEnd') {
        return '$';
      } else if (ast.value === 'tab') {
        return '\\t';
      } else if (ast.value === 'newLine') {
        return '\\n';
      } else if (ast.value === 'cr') {
        return '\\r';
      } else if (ast.value === 'backslash') {
        return '\\';
      } else if (ast.value.startsWith('ref_')) {
        return '\\k<' + ast.value.substring('ref_'.length) + '>';
      } else if (this.astRoot.productions.filter(x => x.identifier.value === ast.value).length > 0) {
        return this.toRegExp2(this.astRoot.productions.filter(x => x.identifier.value === ast.value)[0], 'grammar');
      } else {
        throw new Error(`Unknown identifier: ${ast.value}`);
      }
    }

    throw new Error(`Unknown AST node type: ${ast.type}`);
  }
}

module.exports = EBNFParser;
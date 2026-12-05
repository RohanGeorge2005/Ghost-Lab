/**
 * Safe mathematical expression parser & evaluator (Shunting-Yard -> RPN).
 * Never uses eval() or Function().
 */

const FUNCTIONS = new Set(["sin", "cos", "tan", "log", "ln", "sqrt", "abs"]);

const OPERATORS = {
  "+": { precedence: 1, assoc: "L", args: 2 },
  "-": { precedence: 1, assoc: "L", args: 2 },
  "*": { precedence: 2, assoc: "L", args: 2 },
  "/": { precedence: 2, assoc: "L", args: 2 },
  "%": { precedence: 2, assoc: "L", args: 2 },
  "^": { precedence: 3, assoc: "R", args: 2 },
  "u-": { precedence: 4, assoc: "R", args: 1 },
};

function tokenize(expr) {
  const tokens = [];
  let i = 0;
  const s = expr.replace(/\s+/g, "");

  while (i < s.length) {
    const ch = s[i];

    // Number (including decimals)
    if (/[0-9.]/.test(ch)) {
      let numStr = "";
      let dotCount = 0;
      while (i < s.length && /[0-9.]/.test(s[i])) {
        if (s[i] === ".") dotCount++;
        if (dotCount > 1) throw new Error("Invalid number format");
        numStr += s[i++];
      }
      if (numStr === ".") throw new Error("Invalid number format");
      tokens.push({ type: "num", value: parseFloat(numStr) });
      continue;
    }

    // Identifier (function or constant)
    if (/[a-zA-Z]/.test(ch)) {
      let ident = "";
      while (i < s.length && /[a-zA-Z]/.test(s[i])) {
        ident += s[i++].toLowerCase();
      }
      if (ident === "pi") {
        tokens.push({ type: "num", value: Math.PI });
      } else if (ident === "e") {
        tokens.push({ type: "num", value: Math.E });
      } else if (FUNCTIONS.has(ident)) {
        tokens.push({ type: "func", value: ident });
      } else {
        throw new Error(`Unknown identifier: ${ident}`);
      }
      continue;
    }

    if (ch === "(" || ch === ")") {
      tokens.push({ type: "paren", value: ch });
      i++;
      continue;
    }

    if (ch in OPERATORS) {
      const prev = tokens[tokens.length - 1];
      const isUnaryMinus =
        ch === "-" &&
        (!prev ||
          prev.type === "op" ||
          (prev.type === "paren" && prev.value === "("));
      tokens.push({ type: "op", value: isUnaryMinus ? "u-" : ch });
      i++;
      continue;
    }

    throw new Error(`Unexpected character: ${ch}`);
  }

  return tokens;
}

function toRPN(tokens) {
  const output = [];
  const stack = [];

  for (const token of tokens) {
    if (token.type === "num") {
      output.push(token);
    } else if (token.type === "func") {
      stack.push(token);
    } else if (token.type === "op") {
      const o1 = OPERATORS[token.value];
      while (stack.length > 0) {
        const top = stack[stack.length - 1];
        if (top.type === "op") {
          const o2 = OPERATORS[top.value];
          if (
            (o1.assoc === "L" && o1.precedence <= o2.precedence) ||
            (o1.assoc === "R" && o1.precedence < o2.precedence)
          ) {
            output.push(stack.pop());
            continue;
          }
        } else if (top.type === "func") {
          output.push(stack.pop());
          continue;
        }
        break;
      }
      stack.push(token);
    } else if (token.type === "paren" && token.value === "(") {
      stack.push(token);
    } else if (token.type === "paren" && token.value === ")") {
      let foundLeft = false;
      while (stack.length > 0) {
        const top = stack.pop();
        if (top.type === "paren" && top.value === "(") {
          foundLeft = true;
          break;
        }
        output.push(top);
      }
      if (!foundLeft) throw new Error("Mismatched parentheses");
      if (stack.length > 0 && stack[stack.length - 1].type === "func") {
        output.push(stack.pop());
      }
    }
  }

  while (stack.length > 0) {
    const top = stack.pop();
    if (top.type === "paren") throw new Error("Mismatched parentheses");
    output.push(top);
  }

  return output;
}

export function evaluateExpression(expr, angleMode = "DEG") {
  if (!expr || !expr.trim()) throw new Error("Empty expression");
  const tokens = tokenize(expr);
  const rpn = toRPN(tokens);
  const stack = [];

  const toRad = (v) => (angleMode === "DEG" ? (v * Math.PI) / 180 : v);

  for (const token of rpn) {
    if (token.type === "num") {
      stack.push(token.value);
    } else if (token.type === "op") {
      if (token.value === "u-") {
        if (stack.length < 1) throw new Error("Invalid expression");
        stack.push(-stack.pop());
      } else {
        if (stack.length < 2) throw new Error("Invalid expression");
        const b = stack.pop();
        const a = stack.pop();
        switch (token.value) {
          case "+":
            stack.push(a + b);
            break;
          case "-":
            stack.push(a - b);
            break;
          case "*":
            stack.push(a * b);
            break;
          case "/":
            if (b === 0) throw new Error("Division by zero");
            stack.push(a / b);
            break;
          case "%":
            stack.push((a * b) / 100);
            break;
          case "^":
            stack.push(Math.pow(a, b));
            break;
          default:
            throw new Error("Unknown operator");
        }
      }
    } else if (token.type === "func") {
      if (stack.length < 1) throw new Error("Invalid function argument");
      const v = stack.pop();
      switch (token.value) {
        case "sin":
          stack.push(Math.sin(toRad(v)));
          break;
        case "cos":
          stack.push(Math.cos(toRad(v)));
          break;
        case "tan":
          stack.push(Math.tan(toRad(v)));
          break;
        case "log":
          if (v <= 0) throw new Error("Logarithm domain error");
          stack.push(Math.log10(v));
          break;
        case "ln":
          if (v <= 0) throw new Error("Logarithm domain error");
          stack.push(Math.log(v));
          break;
        case "sqrt":
          if (v < 0) throw new Error("Square root of negative");
          stack.push(Math.sqrt(v));
          break;
        case "abs":
          stack.push(Math.abs(v));
          break;
        default:
          throw new Error("Unknown function");
      }
    }
  }

  if (stack.length !== 1 || !Number.isFinite(stack[0])) {
    throw new Error("Invalid expression");
  }

  // Clean floating point noise like 1e-16 for sin(180)
  const res = stack[0];
  return Math.abs(res) < 1e-12 ? 0 : Number(res.toPrecision(12));
}

from __future__ import annotations

import ast
import math
import operator
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel


app = FastAPI(title="Modern Calculator")

STATIC_DIR = Path(__file__).parent / "static"
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


class CalculationRequest(BaseModel):
    expression: str | None = None
    a: float | None = None
    b: float | None = None
    operation: str | None = None


BIN_OPS: dict[type[ast.operator], Any] = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
    ast.Mod: operator.mod,
    ast.Pow: operator.pow,
}

UNARY_OPS: dict[type[ast.unaryop], Any] = {
    ast.UAdd: operator.pos,
    ast.USub: operator.neg,
}


def evaluate_expression(expression: str) -> float | int:
    if not expression or not expression.strip():
        raise ValueError("Expression cannot be empty")

    try:
        tree = ast.parse(expression, mode="eval")
    except SyntaxError as exc:
        raise ValueError("Invalid expression") from exc

    def evaluate(node: ast.AST) -> float | int:
        if isinstance(node, ast.Expression):
            return evaluate(node.body)
        if isinstance(node, ast.Constant):
            if isinstance(node.value, bool) or not isinstance(node.value, (int, float)):
                raise ValueError("Only numbers are allowed")
            return node.value
        if isinstance(node, ast.BinOp) and type(node.op) in BIN_OPS:
            left = evaluate(node.left)
            right = evaluate(node.right)
            try:
                result = BIN_OPS[type(node.op)](left, right)
            except (ArithmeticError, OverflowError) as exc:
                raise ValueError(str(exc) or "Calculation error") from exc
            if isinstance(result, complex):
                raise ValueError("Result must be a real number")
            if isinstance(result, float) and (math.isinf(result) or math.isnan(result)):
                raise ValueError("Result is not a finite number")
            return result
        if isinstance(node, ast.UnaryOp) and type(node.op) in UNARY_OPS:
            return UNARY_OPS[type(node.op)](evaluate(node.operand))
        raise ValueError("Unsupported expression")

    return evaluate(tree)


@app.get("/")
def index() -> FileResponse:
    return FileResponse(STATIC_DIR / "index.html")


@app.post("/api/calc")
def calculate(request: CalculationRequest) -> dict[str, float | int | str]:
    try:
        if request.expression is not None:
            expression = request.expression
        elif request.a is not None and request.b is not None and request.operation:
            operators = {
                "add": "+",
                "subtract": "-",
                "multiply": "*",
                "divide": "/",
                "mod": "%",
                "power": "**",
            }
            symbol = operators.get(request.operation.lower())
            if symbol is None:
                raise ValueError("Unsupported operation")
            expression = f"{request.a} {symbol} {request.b}"
        else:
            raise ValueError("Provide expression or a, b, and operation")

        result = evaluate_expression(expression)
        return {"result": result, "expression": expression}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/calc")
def calculate_get(
    expression: str = Query(...),
) -> dict[str, float | int | str]:
    try:
        result = evaluate_expression(expression)
        return {"result": result, "expression": expression}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
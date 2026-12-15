/**
 * Evaluates a wiki data module (`return { ... }`) and converts the result to plain JS.
 * Uses a real Lua VM because the modules are not pure literals (arithmetic such as `1/140`,
 * `local t = {...} return t`, block comments, escaped quotes). No standard library is opened,
 * so the code can do nothing but compute a value, and an instruction budget stops runaway loops.
 */
import fengari from 'fengari';

const { lua, lauxlib, to_luastring } = fengari;

export type LuaValue = null | boolean | number | string | LuaValue[] | { [key: string]: LuaValue };

const INSTRUCTION_BUDGET = 50_000_000;
const MAX_DEPTH = 32;

function convert(L: fengari.LuaState, idx: number, depth: number): LuaValue {
  switch (lua.lua_type(L, idx)) {
    case lua.LUA_TNIL:
      return null;
    case lua.LUA_TBOOLEAN:
      return lua.lua_toboolean(L, idx);
    case lua.LUA_TNUMBER:
      return lua.lua_tonumber(L, idx);
    case lua.LUA_TSTRING:
      return lua.lua_tojsstring(L, idx);
    case lua.LUA_TTABLE: {
      if (depth > MAX_DEPTH) throw new Error('Lua table nested too deeply');
      const entries: [string | number, LuaValue][] = [];
      lua.lua_pushvalue(L, idx);
      lua.lua_pushnil(L);
      while (lua.lua_next(L, -2) !== 0) {
        // Stack: table, key, value. Never call tostring on the key in place (it confuses lua_next).
        const key =
          lua.lua_type(L, -2) === lua.LUA_TNUMBER
            ? lua.lua_tonumber(L, -2)
            : lua.lua_tojsstring(L, -2);
        entries.push([key, convert(L, lua.lua_gettop(L), depth + 1)]);
        lua.lua_pop(L, 1);
      }
      lua.lua_pop(L, 1);
      const isArray =
        entries.every(([k], i) => k === i + 1) ||
        (entries.every(([k]) => typeof k === 'number' && Number.isInteger(k)) &&
          new Set(entries.map(([k]) => k)).size === entries.length &&
          Math.min(...entries.map(([k]) => k as number)) === 1 &&
          Math.max(...entries.map(([k]) => k as number)) === entries.length);
      if (isArray) {
        return entries.sort((a, b) => (a[0] as number) - (b[0] as number)).map(([, v]) => v);
      }
      const obj: { [key: string]: LuaValue } = {};
      for (const [k, v] of entries) obj[String(k)] = v;
      return obj;
    }
    default:
      throw new Error('Lua module returned an unsupported value (function/userdata)');
  }
}

/** Runs `source` and returns its first return value. Empty tables come back as `[]`. */
export function evalLuaModule(source: string): LuaValue {
  const L = lauxlib.luaL_newstate();
  try {
    lua.lua_sethook(
      L,
      (state) => {
        lauxlib.luaL_error(state, to_luastring('instruction budget exceeded'));
      },
      lua.LUA_MASKCOUNT,
      INSTRUCTION_BUDGET,
    );
    if (lauxlib.luaL_loadstring(L, to_luastring(source)) !== lua.LUA_OK) {
      throw new Error(`Lua syntax error: ${lua.lua_tojsstring(L, -1)}`);
    }
    if (lua.lua_pcall(L, 0, 1, 0) !== lua.LUA_OK) {
      throw new Error(`Lua runtime error: ${lua.lua_tojsstring(L, -1)}`);
    }
    return convert(L, lua.lua_gettop(L), 0);
  } finally {
    lua.lua_close(L);
  }
}

export function isLuaObject(v: LuaValue | undefined): v is { [key: string]: LuaValue } {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

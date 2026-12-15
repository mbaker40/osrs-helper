/** Minimal typings for the parts of fengari (a Lua 5.3 VM in JavaScript) that lua.ts uses. */
declare module 'fengari' {
  export type LuaState = { readonly __luaState: unique symbol };
  export const lua: {
    LUA_OK: number;
    LUA_TNIL: number;
    LUA_TBOOLEAN: number;
    LUA_TNUMBER: number;
    LUA_TSTRING: number;
    LUA_TTABLE: number;
    LUA_MASKCOUNT: number;
    lua_pcall(L: LuaState, nargs: number, nresults: number, msgh: number): number;
    lua_type(L: LuaState, idx: number): number;
    lua_toboolean(L: LuaState, idx: number): boolean;
    lua_tonumber(L: LuaState, idx: number): number;
    lua_tojsstring(L: LuaState, idx: number): string;
    lua_pushnil(L: LuaState): void;
    lua_pushvalue(L: LuaState, idx: number): void;
    lua_next(L: LuaState, idx: number): number;
    lua_pop(L: LuaState, n: number): void;
    lua_gettop(L: LuaState): number;
    lua_close(L: LuaState): void;
    lua_sethook(L: LuaState, fn: (L: LuaState) => void, mask: number, count: number): void;
  };
  export const lauxlib: {
    luaL_newstate(): LuaState;
    luaL_loadstring(L: LuaState, s: Uint8Array): number;
    luaL_error(L: LuaState, msg: Uint8Array): number;
  };
  export function to_luastring(s: string): Uint8Array;
}

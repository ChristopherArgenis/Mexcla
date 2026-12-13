// Constantes de ritmo del servicio (compartidas por la cocina y los bots).
// Un cliente espera en el comandero hasta que el chef le toma la orden (sólo el chef puede).
export const CALL_PATIENCE = 32;
// Ritmo de los bots: cocinan bien, pero sin el chef no se dan abasto.
export const BOT_PACE = 0.7;

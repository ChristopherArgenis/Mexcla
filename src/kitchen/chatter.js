// Pláticas de la cocina: los empleados bromean entre ellos y le hablan al chef durante el servicio.
// Sólo vive en la interfaz (no toca la simulación ni su azar). Cada frase es un globo encima del cocinero.

// Diálogos entre dos empleados: {a} habla y {b} contesta.
const PAIRS = [
  ['{b}, ¿me pasas la sal?', 'Ya va… ¿la de grano o la de mis chistes?'],
  ['Huele tan rico que hasta los de la calle se asoman.', '¡Es mi perfume! Se llama Esencia de Comal.'],
  ['{b}, ¿viste el partido ayer?', 'Sí… perdimos más que salsa en mantel blanco.'],
  ['Si el mole tuviera redes sociales, ya sería famoso.', 'Tiene más capas que tu playlist, {a}.'],
  ['Mi abuela picaba cebolla sin llorar.', 'La mía sí lloraba… pero de lo rico que le quedaba.'],
  ['¿Quién dejó el cucharón en el refri?', 'Fui yo, {a}. Para enfriar las ideas.'],
  ['{b}, hoy te ves muy profesional.', 'Es el gorro: me da más diez de sazón.'],
  ['¿Ya viste cuánta gente viene?', '¡Que no panda el cúnico!'],
  ['Ese olor a tortilla recién hecha…', 'Es la mejor música de la cocina.'],
  ['Algún día voy a abrir mi propia fonda.', '¿Y me contratas de subchef, verdad?'],
  ['{b}, ¿cuántos chiles le pusiste?', 'Los suficientes para que nos recuerden.'],
  ['¡Este comal está más caliente que el chisme del barrio!', '¿Qué chisme? Cuéntamelo después del turno.'],
  ['¿Sabías que el aguacate es una fruta?', '¡Y yo que comía guacamole como postre!'],
  ['¡Ya casi es hora de la comida!', 'En una fonda siempre es hora de la comida, {a}.'],
  ['Prometo no probar la salsa… otra vez.', 'Ya van tres "otra vez" hoy.'],
  ['Si me ves bailando es porque la cumbia me ayuda a picar.', 'Con ese ritmo picas hasta el aire.'],
  ['¿Por qué el tomate se puso rojo?', '¡Porque vio a la ensalada sin aderezo!'],
  ['¿Qué le dijo una tortilla a otra?', '¡Qué onda, te ves bien calientita!'],
  ['¿Qué hace una abeja en el gimnasio?', '¡Zum-ba!'],
  ['Hoy traigo buena vibra.', 'Se nota: hasta las cebollas se ven contentas.'],
  ['La señora del sombrero ya es de la casa.', 'Viene diario. Hay que darle su credencial.'],
  ['Necesito vacaciones.', 'Yo también… en la playa, comiendo pescado zarandeado.'],
  ['{b}, tu salsa verde es arte.', 'Gracias, la firmo con cilantro.'],
  ['¿Le echaste epazote a los frijoles?', 'Claro, sin epazote no hay fiesta.'],
  ['¿Qué le dijo el limón a la sandía?', '¡No te pongas roja, que me exprimo de risa!'],
  ['Hoy sí me desayuné bien: tres tacos.', 'Eso no es desayuno, {a}, es entrenamiento.'],
  ['¿Te acuerdas de mi primer día? Quemé el arroz.', '¿Cómo olvidarlo? Todavía huele la campana.'],
  ['{b}, ¿qué es lo más rico del menú?', 'Lo que hacemos juntos, {a}.'],
];

// Comentarios sueltos al chef.
const TO_CHEF = [
  '¡Chef, hoy sí nos lucimos!',
  'Chef, ¿un cafecito de olla al terminar?',
  'Usted dirige, chef, y nosotros le ponemos sazón.',
  'Chef, ¿qué le dijo el frijol a la tortilla? ¡Envuélveme!',
  'Chef, un día me tiene que enseñar su receta secreta.',
  'Con usted al mando hasta el molcajete muele más rápido.',
  '¡Qué buen ritmo trae hoy, chef!',
  'Chef, si necesita manos, aquí tengo dos.',
  'Chef, ¿y si le ponemos una cumbia más movida?',
  'Ese último plato se veía de revista, chef.',
  'Chef, prometo no comerme los totopos… bueno, sólo uno.',
  'Mi mamá dice que trabajo en la mejor fonda del pueblo.',
  'Chef, ¿se dio cuenta de que hoy huele a éxito?',
  'Chef, échenos la mano en la cocina cuando pueda.',
];

// Clientes: saludan, piden, se impacientan, agradecen o se van. {d} = el platillo.
const CUST = {
  arrive: ['¡Buenas! ¿Ya se puede pedir?', '¡Qué rico huele desde la calle!', 'Me dijeron que aquí se come como en casa.', '¡Buenas tardes! Vengo con hambre.', '¿Me toma la orden, por favor?', 'Vengo por recomendación de mi comadre.'],
  order: ['Un {d}, por favor.', 'Se me antojó un {d}.', 'Me da un {d}, bien servido.', 'Quiero el {d}, ¡dicen que es el mejor!', 'Para mí un {d}, y sin prisa… bueno, con poquita.'],
  wait: ['¿Ya mero sale lo mío?', 'Huele tan rico que me ruge la panza.', 'Joven, ¿falta mucho para mi {d}?', 'Aquí sigo, eh… con hambre.', 'Ya me comí todos los totopos.'],
  callWait: ['¿Hola? ¿Alguien me toma la orden?', '¡Chef! ¡Aquí afuera!', 'Llevo rato esperando para pedir…'],
  thanks: ['¡Gracias! Se ve riquísimo.', '¡Mmm, como el de mi abuela!', '¡Esto sí es sazón!', '¡Provecho para mí! Regreso mañana.', '¡Qué buena pinta! Gracias, chef.'],
  leave: ['Ya me voy, tardaron mucho…', 'Mejor como en otro lado.', 'Uy, se me hizo tarde. ¡Otro día!'],
};
// Lo que dice el chef (el jugador) al atender.
const CHEF = {
  take: ['¡Bienvenido! ¿Qué le sirvo?', '¡Enseguida lo atendemos!', '¡Pásele, pásele!', '¿Qué se le antoja hoy?'],
  serve: ['¡Aquí tiene su {d}!', '¡Que lo disfrute!', '¡Provecho!', '¡Calientito, como debe ser!'],
};

const LINES = {
  start: ['¡A darle, que hoy viene gente!', '¡Manos a la obra, chef!', 'Delantal puesto, cuchillo afilado. ¡Listos!'],
  call: ['¡Chef, hay un cliente en el comandero!', 'Chef, el #{n} quiere ordenar.', '¡Chef, lo buscan en el comandero!', 'Chef, alguien está esperando para pedir.'],
  callLate: ['¡Chef, el #{n} ya se va a ir!', '¡Corra, chef, que el #{n} se desespera!'],
  ready: ['¡Chef, el #{n} está listo para salir!', '¡Plato #{n} listo! ¡A la ventanilla, chef!', 'El #{n} ya está, chef, ¡que no se enfríe!'],
  readyLate: ['¡Chef, el #{n} se enfría!', 'Chef, el #{n} sigue esperando en la isla.'],
  serve: ['¡Eso, chef!', '¡Otro cliente feliz!', '¡Así se hace!', '¡Esa propina huele a éxito!', '¡Uno más para la cuenta!'],
  cancel: ['Uy… se nos fue uno. ¡Ánimo, al siguiente!', 'No pasa nada, chef, el próximo sale.', 'Ni modo, a ponerle más ganas.'],
  burn: ['¡Huele a quemado! … ¿fui yo?', '¡Ay, se nos pasó el comal!', 'Eso estaba doradito… demasiado doradito.'],
  busy: ['¡Chef, nos estamos llenando, ayúdenos en la cocina!', '¡Chef, no nos damos abasto!', '¡Necesitamos refuerzos, chef!'],
  bored: ['¡Chef, tómele la orden al cliente, que nos aburrimos!', 'Chef, aquí estamos listos, sólo falta la comanda.'],
  lastHour: ['¡Última hora! Ya casi la libramos.', '¡Un empujón más y cerramos!'],
};

// Frases según el modo de ser de cada cocinero.
const PERS_LINES = {
  alegre: ['¡Qué bonito día para cocinar!', '¡Ánimo, equipo, que esto vuela!', '¿Quién quiere oír un chiste? … ¡después del turno!', 'Cocinar con ustedes es lo mejor.'],
  tranquilo: ['Con calma, que todo sale.', 'Un plato a la vez, sin prisa pero sin pausa.', 'Respira, que el mole no se va a ir.', 'Tranquilos, ya hemos sacado servicios peores.'],
  nervioso: ['¿Y si se nos acumulan? … no, no, todo bien.', '¡Ay, cuántas comandas! Respiro… sigo.', '¿Lo hice bien, chef? ¿Sí, verdad?', 'Ya me tiemblan las manos… de emoción.'],
  perfeccionista: ['Ese corte no quedó parejo… lo repito.', 'Dos gramos más de sal. Ahí está.', 'Un plato bien emplatado vale el doble.', 'Si se hace, se hace bien.'],
  acelerado: ['¡Voy, voy, voy!', '¡Ya llegué! … ¿a qué venía?', '¡Más rápido que el camión de las tortillas!', '¡Abran paso, que llevo prisa!'],
};
const GUSTO_LINES = {
  moler: ['El molcajete es mi lugar feliz.', 'Nada como el ruido de la piedra moliendo chile.', '¡Déjenme moler a mí, que me encanta!'],
  cortar: ['¡Pásenme la cebolla, yo la pico!', 'Picar es como bailar, pero con cuchillo.', 'Mi tabla y yo somos inseparables.'],
  caminar: ['¡Yo llevo eso, me gusta ir y venir!', 'Diez mil pasos antes de la comida.', 'La cocina es mi pista de carreras.'],
  comal: ['Yo cuido el comal, que no se queme nada.', 'Ese doradito perfecto es mi especialidad.', 'El comal me habla: dice "ya voltéame".'],
};
const LOVE_LINES = ['¡Me tocó lo que más me gusta!', 'Esto es lo mío, chef.', 'Para esto nací.'];
const TIRED_LINES = ['Uf… hoy ando cansadito.', 'Chef, ¿un cafecito? Ando sin pilas.', 'Necesito una siesta… después del turno.'];

// Azar propio para no mover el de la simulación.
function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export class Chatter {
  constructor(kitchen, seed = Date.now()) {
    this.k = kitchen;
    this.rnd = makeRng(seed);
    this.lines = []; // { agent, text, until }
    this.next = 6 + this.rnd() * 6; // primera plática
    this.gap = 0; // pausa mínima entre avisos
    this.seen = new Set(); // avisos ya dichos (por comanda)
    this.used = new Set();
    this.flags = {};
    this.queue = []; // respuestas programadas
  }

  get bots() { return this.k.bots; }
  // Un cliente dice algo (se dibuja sobre su cabeza). Pocos a la vez para no tapar la cocina.
  sayCust(o, kind, force = false) {
    if (!o || (!force && (this.custGap > 0 || this.lines.filter((l) => l.cust).length >= 2))) return false;
    const text = this.pick(CUST[kind]).replace(/\{d\}/g, o.dish?.n || 'platillo');
    this.lines = this.lines.filter((l) => l.cust !== o);
    this.lines.push({ cust: o, text, until: this.k.time + Math.min(4.5, 2 + text.length * 0.04), id: `c${o.id}:${this.k.time}` });
    this.custGap = 2.5;
    return true;
  }
  sayChef(kind, o) {
    const p = this.k.player;
    if (!p || this.talking(p)) return;
    this.say(p, this.pick(CHEF[kind]).replace(/\{d\}/g, o?.dish?.n || 'platillo'), 2.4);
  }
  pick(arr) { return arr[Math.floor(this.rnd() * arr.length)]; }
  fill(text, a, b, n) { return text.replace(/\{a\}/g, a?.name || '').replace(/\{b\}/g, b?.name || '').replace(/\{n\}/g, n ?? ''); }
  talking(agent) { return this.lines.some((l) => l.agent === agent); }

  say(agent, text, dur) {
    if (!agent) return;
    this.lines = this.lines.filter((l) => l.agent !== agent);
    const d = dur || Math.min(5.5, 2.2 + text.length * 0.045);
    this.lines.push({ agent, text, until: this.k.time + d, id: `${agent.name}:${this.k.time}` });
  }

  // Elige quién habla: de preferencia alguien que no esté hablando.
  speaker(prefer) {
    const free = this.bots.filter((b) => !this.talking(b));
    if (prefer && !this.talking(prefer)) return prefer;
    return free.length ? this.pick(free) : null;
  }

  // Aviso hacia el chef, con pausa entre avisos para no saturar.
  alert(kind, n, who) {
    if (this.gap > 0 || !this.bots.length) return false;
    const b = this.speaker(who);
    if (!b) return false;
    this.say(b, this.fill(this.pick(LINES[kind]), b, null, n));
    this.gap = 3.2;
    return true;
  }

  event(type, data) {
    // Clientes y chef (también cuando juegas solo).
    if (type === 'order' && this.rnd() < 0.6) this.sayCust(data, 'arrive');
    else if (type === 'take') {
      if (this.rnd() < 0.5) this.sayChef('take', data);
      this.queue.push({ cust: data, kind: 'order', t: 1.2 });
    } else if (type === 'serve') {
      if (this.rnd() < 0.5) this.sayChef('serve', data);
      if (this.rnd() < 0.75) this.queue.push({ cust: data, kind: 'thanks', t: 0.9 });
    } else if (type === 'cancel' && data && !data.reason?.startsWith?.('Desabasto')) this.sayCust(data, 'leave', true);
    if (!this.bots.length) return;
    if (type === 'ready' && data?.by?.isBot) this.alert('ready', data.order.id, data.by);
    else if (type === 'serve' && this.rnd() < 0.45) this.alert('serve');
    else if (type === 'cancel' && this.rnd() < 0.6) this.alert('cancel');
    else if (type === 'burn') this.alert('burn');
  }

  update(dt) {
    const k = this.k;
    if (k.paused || k.ended) return;
    this.lines = this.lines.filter((l) => l.until > k.time);
    for (const q of this.queue) q.t -= dt;
    for (const q of this.queue.filter((x) => x.t <= 0)) {
      if (q.cust) this.sayCust(q.cust, q.kind, true);
      else this.say(q.agent, q.text);
    }
    this.queue = this.queue.filter((x) => x.t > 0);
    // Clientes impacientes (una vez por cliente).
    this.custGap = (this.custGap || 0) - dt;
    for (const o of k.callingOrders()) {
      if (o.callLeft / o.callPatience < 0.4 && !this.seen.has(`cw${o.id}`) && this.sayCust(o, 'callWait')) this.seen.add(`cw${o.id}`);
    }
    for (const o of k.activeOrders()) {
      if (o.left / o.patience < 0.35 && !this.seen.has(`w${o.id}`) && this.sayCust(o, 'wait')) this.seen.add(`w${o.id}`);
    }
    if (!this.bots.length) return;
    this.gap -= dt;

    if (!this.flags.start && k.time > 1.5) { this.flags.start = true; this.say(this.bots[0], this.pick(LINES.start)); this.gap = 3; }
    if (!this.flags.last && k.gameMinutes > 420) { this.flags.last = true; this.alert('lastHour'); }

    // Avisos sobre el comandero y los platos listos.
    for (const o of k.callingOrders()) {
      const waited = o.callPatience - o.callLeft;
      if (waited > 6 && !this.seen.has(`c${o.id}`) && this.alert('call', o.id)) this.seen.add(`c${o.id}`);
      else if (o.callLeft < 10 && !this.seen.has(`cl${o.id}`) && this.alert('callLate', o.id)) this.seen.add(`cl${o.id}`);
    }
    for (const pl of k.plates) {
      const o = pl.order;
      if (!o || pl.carried || !o.comps.every((c) => c.filled)) continue;
      o.readyFor = (o.readyFor || 0) + dt;
      if (o.readyFor > 9 && !this.seen.has(`r${o.id}`) && this.alert('readyLate', o.id)) this.seen.add(`r${o.id}`);
    }
    const busy = k.activeOrders().filter((o) => !o.comps.every((c) => c.filled)).length;
    this.busyFor = busy >= 3 ? (this.busyFor || 0) + dt : 0;
    if (this.busyFor > 12) { if (this.alert('busy')) this.busyFor = -20; }
    const idle = !k.activeOrders().length && k.callingOrders().length;
    this.boredFor = idle ? (this.boredFor || 0) + dt : 0;
    if (this.boredFor > 9) { if (this.alert('bored')) this.boredFor = -25; }

    // Plática libre cuando hay un respiro.
    this.next -= dt;
    if (this.next <= 0 && this.gap <= 0) {
      this.next = 14 + this.rnd() * 14;
      if (busy >= 4) return;
      const me = this.pick(this.bots);
      const def = me?.def || {};
      if (this.rnd() < 0.4 && (PERS_LINES[def.pers] || (def.mood != null && def.mood < 40))) {
        // Algo que sólo diría ese cocinero: su modo de ser, lo que le gusta o su cansancio.
        const love = def.gusto && def.spec && { moler: 'molcajete', cortar: 'cuchillo', caminar: 'pies', comal: 'cuidado' }[def.gusto] === def.spec;
        const pool = def.mood != null && def.mood < 40 ? TIRED_LINES
          : this.rnd() < 0.45 && GUSTO_LINES[def.gusto] ? (love && this.rnd() < 0.4 ? LOVE_LINES : GUSTO_LINES[def.gusto]) : PERS_LINES[def.pers];
        this.say(me, this.pick(pool));
        this.gap = 4;
      } else if (this.bots.length >= 2 && this.rnd() < 0.7) {
        const fresh = PAIRS.filter((_, i) => !this.used.has(`p${i}`));
        const i = PAIRS.indexOf(this.pick(fresh.length ? fresh : PAIRS));
        this.used.add(`p${i}`);
        const ai = Math.floor(this.rnd() * this.bots.length);
        const bi = (ai + 1 + Math.floor(this.rnd() * (this.bots.length - 1))) % this.bots.length;
        const [a, b] = [this.bots[ai], this.bots[bi]];
        this.say(a, this.fill(PAIRS[i][0], a, b));
        this.queue.push({ agent: b, text: this.fill(PAIRS[i][1], a, b), t: 2.6 }); // {a} sigue siendo quien empezó
        this.gap = 6;
      } else {
        const fresh = TO_CHEF.filter((_, i) => !this.used.has(`t${i}`));
        const line = this.pick(fresh.length ? fresh : TO_CHEF);
        this.used.add(`t${TO_CHEF.indexOf(line)}`);
        this.say(this.pick(this.bots), line);
        this.gap = 3.5;
      }
    }
  }
}

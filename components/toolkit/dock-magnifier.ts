/*
 * The macOS Dock's hover zoom. Think of the dock as printed on rubber: the stretch is
 * greatest under the cursor and fades to nothing a few icons away. Each icon is drawn
 * where its stretch of rubber ends up, so icons swell, push their neighbours outwards
 * and lengthen the bar, while the point under the cursor never moves. That also means
 * the buttons can stay put: whichever icon you see under the cursor is always the
 * button that's really there.
 */
const FULL_ZOOM = { main: 2.2, stack: 1.6 }; // smaller in a stack, whose intro sits just above
const REACH = 3.3; // icons either side of the cursor that feel it
const SELECTED = 1.12; // the tool whose description is open
const SHEETS = .17; // how far a stack's fanned sheets stand above its icon, as a share of the icon (see .tk-icon--stack)
const DIMMED = .16; // how much of the zoom is left while a description is open
const HELD = 1.25; // an icon being dragged
const YIELDING = .84; // the icon it's about to swap with
const SCREEN_MARGIN = 16;
const GLASS_MS = 420;
const MOVE_MS = 380; // an icon crossing to a new place, or dropping back into its own

/* An icon on its way to its slot, from `x`,`y` away */
type Move = { x: number; y: number; hop: number; start: number; dropped: boolean };
type Tool = {
  id: string;
  button: HTMLElement;
  icon: HTMLElement;
  start: number;
  end: number;
  bottom: number;
  size: number;
  headroom: number;
  sheets: number;
  lift: number;
  shift: number;
  drop: number;
  scale: number;
  move: Move | null;
};
type Row = {
  name: string;
  element: HTMLElement;
  left: number;
  width: number;
  reach: number;
  zoom: number;
  tools: Tool[];
  /* Things that only move aside: the Back button, the dividers */
  marks: { at: number; move: (shift: number) => void }[];
  x: number;
  targetX: number;
  follow: number; // ms the zoom trails its target by
  amount: number;
  spread: number;
  over: boolean;
};

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const easeOut = (t: number) => 1 - (1 - t) ** 5;
const approach = (from: number, to: number, dt: number, ms: number) => {
  const next = to + (from - to) * Math.exp(-dt / ms);
  return Math.abs(next - to) < .0015 ? to : next;
};

/* Centre of an element within `root`, ignoring any transforms in progress */
export function centreIn(element: HTMLElement, root: HTMLElement) {
  let x = element.offsetWidth / 2;
  let y = element.offsetHeight / 2;
  for (let node: HTMLElement | null = element; node && node !== root; node = node.offsetParent as HTMLElement | null) {
    x += node.offsetLeft;
    y += node.offsetTop;
  }
  return { x, y };
}

export function createDockMagnifier() {
  let dock: HTMLElement | null = null;
  let glass: HTMLElement | null = null;
  let onFrame = () => {};
  let rows: Row[] = [];
  let active = "main";
  let selected: string | null = null;
  /* The icon being dragged: where the pointer is, and which spot of the icon it holds */
  let held: { id: string; grip: { x: number; y: number }; x: number; y: number } | null = null;
  let yielding: string | null = null;
  let frame: number | null = null;
  let lastTime = 0;
  const bar = { from: 0, to: 0, now: 0, start: 0 };

  /* Where the point `u` of a row ends up: u + the stretch between it and the cursor */
  const stretch = (row: Row, u: number) => {
    const d = u - row.x;
    const near = Math.max(-row.reach, Math.min(d, row.reach));
    const area = near / 2 + (row.reach / (2 * Math.PI)) * Math.sin((Math.PI * near) / row.reach);
    return u + (row.zoom - 1) * row.amount * area;
  };

  /* How far a moving icon still is from its slot */
  const remaining = (move: Move | null, time: number) => {
    if (!move) return { x: 0, y: 0 };
    const t = Math.max(0, Math.min((time - move.start) / MOVE_MS, 1));
    const done = 1 - (1 - t) ** 3;
    return { x: move.x * (1 - done), y: move.y * (1 - done) - move.hop * Math.sin(Math.PI * done) };
  };

  /* How far the dragged icon is from its slot, so that the held spot is under the pointer */
  const fromSlot = (row: Row, tool: Tool, { grip, x, y }: NonNullable<typeof held>) => {
    const bounds = row.element.getBoundingClientRect();
    const size = tool.size * tool.scale;
    return { x: x - grip.x * size - bounds.left - (tool.start + tool.end) / 2, y: y - grip.y * size + size / 2 - bounds.top - tool.bottom };
  };

  const draw = (time: number) => {
    if (!glass) return;
    let left = 0;
    let right = 0;
    for (const row of rows) {
      for (const tool of row.tools) {
        const from = stretch(row, tool.start);
        const to = stretch(row, tool.end);
        const swell = (to - from) / (tool.end - tool.start);
        tool.scale = tool.lift < 1 ? swell * tool.lift : Math.max(swell, tool.lift);
        const isHeld = tool.id === held?.id;
        if (held && isHeld) {
          const offset = fromSlot(row, tool, held);
          tool.shift = offset.x;
          tool.drop = offset.y;
        } else {
          const left = remaining(tool.move, time);
          tool.shift = ((from + to - tool.start - tool.end) / 2) * row.spread + left.x;
          tool.drop = left.y;
        }
        tool.icon.style.translate = tool.shift || tool.drop ? `${tool.shift.toFixed(2)}px ${tool.drop.toFixed(2)}px` : "";
        tool.icon.style.scale = tool.scale === 1 ? "" : tool.scale.toFixed(4);
        tool.button.style.zIndex = isHeld ? "3" : tool.move ? (tool.move.dropped ? "2" : "1") : "";
        tool.button.style.setProperty("--rise", `${isHeld ? 0 : rise(tool).toFixed(1)}px`);
      }
      for (const mark of row.marks) mark.move((stretch(row, mark.at) - mark.at) * row.spread);
      left += -stretch(row, 0) * row.spread;
      right += (stretch(row, row.width) - row.width) * row.spread;
    }
    glass.style.width = `${bar.now + left + right}px`;
    glass.style.translate = `calc(-50% + ${(right - left) / 2}px) -50%`;
    onFrame();
  };

  /* How far an icon, with any sheets behind it, stands above the glass */
  const rise = (tool: Tool) => Math.max(0, tool.size * (tool.scale * (1 + tool.sheets) - 1) - tool.headroom);

  const tick = (time: number) => {
    const dt = lastTime ? Math.min(time - lastTime, 64) : 16;
    lastTime = time;
    const still = reducedMotion();
    let moving = false;

    const progress = still ? 1 : Math.min((time - bar.start) / GLASS_MS, 1);
    bar.now = bar.from + (bar.to - bar.from) * easeOut(progress);
    if (progress < 1) moving = true;

    for (const row of rows) {
      const current = row.name === active;
      const amount = still || !current || !row.over ? 0 : selected ? DIMMED : 1;
      const spread = selected && current ? 0 : 1;
      if (row.amount === 0) {
        row.x = row.targetX; // grows where the cursor comes in, rather than sliding there
        row.spread = spread;
      }
      row.x = approach(row.x, row.targetX, dt, row.follow);
      row.amount = still ? amount : approach(row.amount, amount, dt, amount > row.amount ? 65 : 85);
      row.spread = still ? spread : approach(row.spread, spread, dt, 70);
      if (row.amount !== amount || row.spread !== spread || (row.amount > 0 && row.x !== row.targetX)) moving = true;
      for (const tool of row.tools) {
        const lift = tool.id === held?.id ? HELD : tool.id === yielding ? YIELDING : !still && tool.id === selected ? SELECTED : 1;
        tool.lift = still ? lift : approach(tool.lift, lift, dt, 70);
        if (tool.lift !== lift) moving = true;
        if (tool.move && (still || time - tool.move.start >= MOVE_MS)) tool.move = null;
        if (tool.move) moving = true;
      }
    }

    draw(time);
    frame = moving ? requestAnimationFrame(tick) : null;
    if (!moving) lastTime = 0;
  };

  const wake = () => {
    if (frame === null && dock) frame = requestAnimationFrame(tick);
  };

  const rowNamed = (name: string) => rows.find((row) => row.name === name);

  return {
    attach(element: HTMLElement, callback: () => void) {
      dock = element;
      glass = element.querySelector<HTMLElement>(".tk-glass");
      onFrame = callback;
      wake();
    },

    detach() {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      lastTime = 0;
      dock = glass = null;
      onFrame = () => {};
    },

    /* Reads the resting layout, and sends the glass to the current row's width */
    update(name: string, open: string | null) {
      const root = dock;
      if (!root?.offsetWidth) return;
      const room = document.documentElement.clientWidth / 2 - SCREEN_MARGIN;
      const previous = rows;
      const now = performance.now();
      const still = reducedMotion();
      rows = [...root.querySelectorAll<HTMLElement>("[data-view]")].map((element) => {
        const rowName = element.dataset.view ?? "";
        const before = previous.find((row) => row.name === rowName);
        const buttons = [...element.querySelectorAll<HTMLElement>("[data-item]")];
        const rearranged = !still && before?.tools.length === buttons.length && buttons.some((button, index) => button.dataset.item !== before.tools[index].id);
        const tools = buttons.flatMap((button): Tool[] => {
          const icon = button.querySelector<HTMLElement>("[data-slot]");
          if (!icon) return [];
          const id = button.dataset.item ?? "";
          const centre = centreIn(button, element).x;
          const old = before?.tools.find((tool) => tool.id === id);
          const start = centre - button.offsetWidth / 2;
          let move = old?.move ?? null;
          // Given a new slot: set off from wherever it's drawn now, with a small hop over the others
          if (rearranged && old && old.start !== start && id !== held?.id) {
            const left = remaining(old.move, now);
            const x = left.x + old.start - start;
            move = { x, y: left.y, hop: Math.min(22, Math.abs(x) * .16), start: now, dropped: false };
          }
          return [
            {
              id,
              button,
              icon,
              start,
              end: centre + button.offsetWidth / 2,
              bottom: centreIn(icon, element).y + icon.offsetHeight / 2,
              size: icon.offsetWidth,
              headroom: icon.offsetTop,
              sheets: icon.classList.contains("tk-icon--stack") ? SHEETS : 0,
              lift: old?.lift ?? 1,
              shift: old?.shift ?? 0,
              drop: old?.drop ?? 0,
              scale: old?.scale ?? 1,
              move,
            },
          ];
        });
        const back = element.querySelector<HTMLElement>(".tk-back");
        const marks: Row["marks"] = back ? [{ at: centreIn(back, element).x, move: (shift) => (back.style.translate = shift ? `${shift.toFixed(2)}px 0` : "") }] : [];
        element.querySelectorAll<HTMLElement>(".tk-divider").forEach((divider) => {
          marks.push({ at: centreIn(divider, element).x, move: (shift) => (divider.style.translate = shift ? `${shift.toFixed(2)}px 0` : "") });
        });
        const width = element.offsetWidth;
        const reach = REACH * (tools[0] ? tools[0].end - tools[0].start : 1);
        // The bar grows by up to half the reach each way; keep that inside the screen
        const zoom = Math.max(1, Math.min(rowName === "main" ? FULL_ZOOM.main : FULL_ZOOM.stack, 1 + (2 * (room - width / 2)) / reach));
        return {
          name: rowName,
          element,
          left: centreIn(element, root).x - width / 2,
          width,
          reach,
          zoom,
          tools,
          marks,
          x: before?.x ?? 0,
          targetX: before?.targetX ?? 0,
          follow: before?.follow ?? 20,
          amount: before?.amount ?? 0,
          spread: before?.spread ?? 1,
          over: before?.over ?? false,
        };
      });

      active = name;
      selected = open;
      rows.forEach((row) => {
        if (row.name !== name) row.over = false;
      });
      const target = rowNamed(name)?.width ?? 0;
      if (target !== bar.to) {
        bar.from = bar.to ? bar.now : target; // no animation the first time
        bar.to = target;
        bar.start = performance.now();
      }
      wake();
    },

    /* The cursor is over a row, `x` px from the row's left. Returns the tool it's on, going by
       resting slots: mid-zoom the icons are still sliding, but this is the one arriving there. */
    point(name: string, x: number) {
      const row = rowNamed(name);
      if (!row?.tools.length) return null;
      row.over = name === "main" || x > row.tools[0].start - 9; // not on the Back button
      if (row.over) {
        row.targetX = x;
        row.follow = 18;
      }
      wake();
      return row.tools.find((tool) => x >= tool.start && x < tool.end)?.id ?? null;
    },

    /* Keyboard focus zooms the same way, centred on the tool */
    focus(id: string) {
      const row = rowNamed(active);
      const tool = row?.tools.find((candidate) => candidate.id === id);
      if (!row || !tool) return;
      row.over = true;
      row.targetX = (tool.start + tool.end) / 2;
      row.follow = 70;
      wake();
    },

    leave() {
      rows.forEach((row) => (row.over = false));
      wake();
    },

    /* Dragging. The icon leaves its slot and follows the pointer, held by the spot it was
       picked up by, and the zoom rests so that the others are easy to aim at. */
    grab(id: string, grip: { x: number; y: number }) {
      const tool = rowNamed(active)?.tools.find((candidate) => candidate.id === id);
      if (!tool) return;
      const bounds = tool.icon.getBoundingClientRect();
      held = { id, grip, x: bounds.left + (grip.x + .5) * bounds.width, y: bounds.top + (grip.y + .5) * bounds.height };
      tool.move = null;
      tool.button.dataset.held = "true";
      rows.forEach((row) => (row.over = false));
      wake();
    },

    drag(x: number, y: number) {
      if (!held) return;
      held.x = x;
      held.y = y;
      wake();
    },

    /* The icons underneath the one being dragged, and how much of each it covers, 0 to 1:
       `across` is sideways only, `share` allows for its height above the dock as well */
    covered() {
      const row = rowNamed(active);
      const tool = row?.tools.find((candidate) => candidate.id === held?.id);
      if (!held || !row || !tool) return [];
      const bounds = row.element.getBoundingClientRect();
      const size = tool.size * HELD;
      const x = held.x - held.grip.x * size - bounds.left;
      const y = held.y - held.grip.y * size - bounds.top;
      return row.tools.flatMap((other) => {
        if (other === tool) return [];
        const overlap = (distance: number) => Math.max(0, Math.min(1, ((size + other.size) / 2 - Math.abs(distance)) / other.size));
        const across = overlap(x - (other.start + other.end) / 2);
        const share = Math.min(across, overlap(y - (other.bottom - other.size / 2)));
        return share ? [{ id: other.id, share, across }] : [];
      });
    },

    /* The icon that's about to swap with the one being dragged */
    yieldBy(id: string | null) {
      yielding = id;
      wake();
    },

    release() {
      const row = rowNamed(active);
      const tool = row?.tools.find((candidate) => candidate.id === held?.id);
      const offset = held && row && tool && fromSlot(row, tool, held); // it may have just been given a new slot
      held = null;
      if (!tool || !offset) return;
      delete tool.button.dataset.held;
      tool.move = { ...offset, hop: 0, start: performance.now(), dropped: true };
      wake();
    },

    /* Where a tool in the current row is drawn right now, and where it rests, in the dock's coordinates */
    locate(id: string) {
      const row = rowNamed(active);
      const tool = row?.tools.find((candidate) => candidate.id === id);
      if (!row || !tool) return null;
      const rest = row.left + (tool.start + tool.end) / 2;
      return { rest, centre: rest + tool.shift, rise: rise(tool) };
    },
  };
}

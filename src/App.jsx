import React, { useState, useRef, useEffect, useMemo, useCallback } from "react";
import * as Tone from "tone";
import {
  RotateCw, Undo2, RefreshCw, Lightbulb, Map as MapIcon,
  BookOpen, Volume2, VolumeX, ArrowLeft, Sparkles, Lock, Check,
} from "lucide-react";

/* ============================================================
   PENTOMINO ENGINE
   ============================================================ */

const PENTOMINOES = {
  F: [[0,1],[0,2],[1,0],[1,1],[2,1]],
  I: [[0,0],[1,0],[2,0],[3,0],[4,0]],
  L: [[0,0],[1,0],[2,0],[3,0],[3,1]],
  N: [[0,1],[1,1],[2,0],[2,1],[3,0]],
  P: [[0,0],[0,1],[1,0],[1,1],[2,0]],
  T: [[0,0],[0,1],[0,2],[1,1],[2,1]],
  U: [[0,0],[0,2],[1,0],[1,1],[1,2]],
  V: [[0,0],[1,0],[2,0],[2,1],[2,2]],
  W: [[0,0],[1,0],[1,1],[2,1],[2,2]],
  X: [[0,1],[1,0],[1,1],[1,2],[2,1]],
  Y: [[0,1],[1,0],[1,1],[2,1],[3,1]],
  Z: [[0,0],[0,1],[1,1],[2,1],[2,2]],
};

const PIECE_COLORS = {
  F: "#7fb069", I: "#4ea8de", L: "#f4a261", N: "#c77dff", P: "#ffb703",
  T: "#52b788", U: "#e76f51", V: "#8ecae6", W: "#ff9f1c", X: "#f72585",
  Y: "#90be6d", Z: "#ee9b00",
};

function normalize(cells) {
  const minR = Math.min(...cells.map((c) => c[0]));
  const minC = Math.min(...cells.map((c) => c[1]));
  return cells
    .map(([r, c]) => [r - minR, c - minC])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}
function rotate90(cells) {
  return normalize(cells.map(([r, c]) => [c, -r]));
}
function cellsKey(cells) {
  return cells.map((c) => c.join(",")).join("|");
}
function getOrientations(cells) {
  const seen = new Set();
  const out = [];
  let cur = normalize(cells);
  for (let i = 0; i < 4; i++) {
    const k = cellsKey(cur);
    if (!seen.has(k)) {
      seen.add(k);
      out.push(cur);
    }
    cur = rotate90(cur);
  }
  return out;
}
function bounds(cells) {
  const maxR = Math.max(...cells.map((c) => c[0]));
  const maxC = Math.max(...cells.map((c) => c[1]));
  return { rows: maxR + 1, cols: maxC + 1 };
}

/* ============================================================
   LEVEL DATA — every silhouette below is a verified exact
   pentomino tiling (found via backtracking search), so every
   puzzle is guaranteed solvable.
   ============================================================ */

const LEVELS = [
  {
    id: 1, name: "Leaf", icon: "🍃",
    desc: "The first spark of green returns to the forest floor.",
    w: 5, h: 5,
    region: [[0,2],[1,0],[1,1],[1,2],[1,3],[1,4],[2,0],[2,1],[2,2],[2,3],[2,4],[3,1],[3,2],[3,3],[4,2]],
    solution: {
      W: [[2,0],[2,1],[3,1],[3,2],[4,2]],
      P: [[1,3],[1,4],[2,3],[2,4],[3,3]],
      T: [[0,2],[1,0],[1,1],[1,2],[2,2]],
    },
  },
  {
    id: 2, name: "Mushroom", icon: "🍄",
    desc: "A cheerful cap pushes up through the moss.",
    w: 5, h: 6,
    region: [[0,1],[0,2],[0,3],[1,0],[1,1],[1,2],[1,3],[1,4],[2,1],[2,2],[2,3],[3,1],[3,2],[3,3],[4,1],[4,2],[4,3],[5,1],[5,2],[5,3]],
    solution: {
      F: [[0,1],[0,2],[1,0],[1,1],[2,1]],
      N: [[2,2],[3,1],[3,2],[4,1],[5,1]],
      P: [[3,3],[4,2],[4,3],[5,2],[5,3]],
      X: [[0,3],[1,2],[1,3],[1,4],[2,3]],
    },
  },
  {
    id: 3, name: "Tree", icon: "🌳",
    desc: "Roots deepen, branches reach for the light again.",
    w: 5, h: 9,
    region: [[0,2],[1,1],[1,2],[1,3],[2,0],[2,1],[2,2],[2,3],[2,4],[3,1],[3,2],[3,3],[4,0],[4,1],[4,2],[4,3],[4,4],[5,1],[5,2],[6,1],[6,2],[7,1],[7,2],[8,1],[8,2]],
    solution: {
      P: [[6,2],[7,1],[7,2],[8,1],[8,2]],
      T: [[3,2],[4,2],[4,3],[4,4],[5,2]],
      W: [[0,2],[1,1],[1,2],[2,0],[2,1]],
      X: [[1,3],[2,2],[2,3],[2,4],[3,3]],
      Y: [[3,1],[4,0],[4,1],[5,1],[6,1]],
    },
  },
  {
    id: 4, name: "Bird", icon: "🐦",
    desc: "Wings remember the shape of flight.",
    w: 8, h: 5,
    region: [[0,5],[0,6],[1,3],[1,4],[1,5],[1,6],[1,7],[2,0],[2,1],[2,2],[2,3],[2,4],[2,5],[2,6],[2,7],[3,0],[3,1],[3,2],[3,3],[3,4],[3,5],[4,1],[4,2],[4,3],[4,4]],
    solution: {
      N: [[1,3],[1,4],[1,5],[2,5],[2,6]],
      L: [[2,0],[2,1],[2,2],[2,3],[3,0]],
      P: [[3,1],[3,2],[4,1],[4,2],[4,3]],
      W: [[0,5],[0,6],[1,6],[1,7],[2,7]],
      X: [[2,4],[3,3],[3,4],[3,5],[4,4]],
    },
  },
  {
    id: 5, name: "Fox", icon: "🦊",
    desc: "A quick shadow slips back between the ferns.",
    w: 7, h: 6,
    region: [[0,1],[0,2],[0,5],[0,6],[1,1],[1,2],[1,3],[1,4],[1,5],[1,6],[2,0],[2,1],[2,2],[2,3],[2,4],[2,5],[3,0],[3,1],[3,2],[3,3],[3,4],[3,5],[4,1],[4,2],[4,3],[4,4],[5,2],[5,3],[5,4],[5,5]],
    solution: {
      F: [[2,3],[2,4],[3,2],[3,3],[4,3]],
      P: [[0,5],[0,6],[1,5],[1,6],[2,5]],
      N: [[0,1],[1,1],[2,0],[2,1],[3,0]],
      W: [[3,1],[4,1],[4,2],[5,2],[5,3]],
      T: [[0,2],[1,2],[1,3],[1,4],[2,2]],
      U: [[3,4],[3,5],[4,4],[5,4],[5,5]],
    },
  },
  {
    id: 6, name: "Cabin", icon: "🛖",
    desc: "Smoke curls from a chimney once more.",
    w: 6, h: 6,
    region: [[0,2],[0,3],[1,1],[1,2],[1,3],[1,4],[2,0],[2,1],[2,2],[2,3],[2,4],[2,5],[3,0],[3,1],[3,2],[3,3],[3,4],[3,5],[4,0],[4,1],[4,2],[4,3],[4,4],[4,5],[5,0],[5,1],[5,2],[5,3],[5,4],[5,5]],
    solution: {
      T: [[3,5],[4,3],[4,4],[4,5],[5,5]],
      L: [[2,0],[3,0],[4,0],[5,0],[5,1]],
      Y: [[2,3],[3,1],[3,2],[3,3],[3,4]],
      W: [[0,3],[1,3],[1,4],[2,4],[2,5]],
      N: [[4,1],[4,2],[5,2],[5,3],[5,4]],
      P: [[0,2],[1,1],[1,2],[2,1],[2,2]],
    },
  },
  {
    id: 7, name: "Bridge", icon: "🌉",
    desc: "The two banks of the stream are joined again.",
    w: 9, h: 5,
    region: [[0,0],[0,1],[0,2],[0,3],[0,4],[0,5],[0,6],[0,7],[0,8],[1,0],[1,1],[1,2],[1,3],[1,4],[1,5],[1,6],[1,7],[1,8],[2,0],[2,1],[2,2],[2,6],[2,7],[2,8],[3,0],[3,1],[3,2],[3,6],[3,7],[3,8],[4,0],[4,1],[4,6],[4,7],[4,8]],
    solution: {
      I: [[0,3],[0,4],[0,5],[0,6],[0,7]],
      N: [[0,0],[0,1],[0,2],[1,2],[1,3]],
      P: [[1,0],[1,1],[2,0],[2,1],[3,0]],
      T: [[2,7],[3,7],[4,6],[4,7],[4,8]],
      V: [[1,4],[1,5],[1,6],[2,6],[3,6]],
      W: [[2,2],[3,1],[3,2],[4,0],[4,1]],
      Y: [[0,8],[1,7],[1,8],[2,8],[3,8]],
    },
  },
  {
    id: 8, name: "Campfire", icon: "🔥",
    desc: "Warmth returns to the heart of the clearing.",
    w: 7, h: 7,
    region: [[0,3],[1,1],[1,2],[1,3],[1,4],[1,5],[2,0],[2,1],[2,2],[2,3],[2,4],[2,5],[2,6],[3,0],[3,1],[3,2],[3,3],[3,4],[3,5],[3,6],[4,0],[4,1],[4,2],[4,3],[4,4],[4,5],[4,6],[5,1],[5,2],[5,4],[5,5],[6,1],[6,2],[6,4],[6,5]],
    solution: {
      N: [[2,6],[3,6],[4,5],[4,6],[5,5]],
      F: [[2,2],[3,1],[3,2],[3,3],[4,3]],
      U: [[2,0],[2,1],[3,0],[4,0],[4,1]],
      Y: [[0,3],[1,1],[1,2],[1,3],[1,4]],
      L: [[3,4],[4,4],[5,4],[6,4],[6,5]],
      T: [[1,5],[2,3],[2,4],[2,5],[3,5]],
      P: [[4,2],[5,1],[5,2],[6,1],[6,2]],
    },
  },
  {
    id: 9, name: "Deer", icon: "🦌",
    desc: "The gentle guardian of the grove steps back into view.",
    w: 9, h: 6,
    region: [[0,1],[0,2],[0,3],[0,5],[0,6],[0,7],[1,1],[1,2],[1,3],[1,4],[1,5],[1,6],[1,7],[2,0],[2,1],[2,2],[2,3],[2,4],[2,5],[2,6],[2,7],[2,8],[3,0],[3,1],[3,2],[3,3],[3,4],[3,5],[3,6],[3,7],[3,8],[4,1],[4,2],[4,3],[4,6],[4,7],[5,1],[5,2],[5,6],[5,7]],
    solution: {
      F: [[2,0],[3,0],[3,1],[3,2],[4,1]],
      I: [[1,6],[2,6],[3,6],[4,6],[5,6]],
      N: [[2,8],[3,7],[3,8],[4,7],[5,7]],
      P: [[1,5],[2,4],[2,5],[3,4],[3,5]],
      U: [[0,1],[0,2],[1,1],[2,1],[2,2]],
      V: [[0,5],[0,6],[0,7],[1,7],[2,7]],
      W: [[3,3],[4,2],[4,3],[5,1],[5,2]],
      X: [[0,3],[1,2],[1,3],[1,4],[2,3]],
    },
  },
  {
    id: 10, name: "Forest Restoration", icon: "🌲",
    desc: "The whole forest wakes, all at once.",
    finale: true,
  },
];

/* ============================================================
   SOUND — tiny Tone.js sfx, all optional / best-effort
   ============================================================ */

function useSound(muted) {
  const synthRef = useRef(null);
  const started = useRef(false);

  const ensure = useCallback(async () => {
    if (started.current) return;
    try {
      await Tone.start();
      synthRef.current = new Tone.Synth({
        oscillator: { type: "sine" },
        envelope: { attack: 0.005, decay: 0.15, sustain: 0.1, release: 0.3 },
      }).toDestination();
      synthRef.current.volume.value = -10;
      started.current = true;
    } catch (e) { /* audio unavailable, ignore */ }
  }, []);

  const play = useCallback((note, dur = "16n") => {
    if (muted) return;
    ensure().then(() => {
      try { synthRef.current && synthRef.current.triggerAttackRelease(note, dur); } catch (e) {}
    });
  }, [muted, ensure]);

  return {
    click: () => play("C5", "32n"),
    snap: () => play("E5", "16n"),
    invalid: () => play("F3", "16n"),
    success: () => {
      if (muted) return;
      ensure().then(() => {
        try {
          const s = synthRef.current;
          const now = Tone.now();
          s.triggerAttackRelease("C5", "8n", now);
          s.triggerAttackRelease("E5", "8n", now + 0.12);
          s.triggerAttackRelease("G5", "8n", now + 0.24);
          s.triggerAttackRelease("C6", "4n", now + 0.36);
        } catch (e) {}
      });
    },
    unlock: () => play("A5", "8n"),
    ensure,
  };
}

/* ============================================================
   SMALL PRESENTATIONAL PIECES
   ============================================================ */

function PentominoGlyph({ letter, cells, size = 14, color }) {
  const { rows, cols } = bounds(cells);
  const set = new Set(cells.map((c) => c.join(",")));
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: `repeat(${cols}, ${size}px)`,
        gridTemplateRows: `repeat(${rows}, ${size}px)`,
        gap: 1,
      }}
    >
      {Array.from({ length: rows }).map((_, r) =>
        Array.from({ length: cols }).map((_, c) => {
          const filled = set.has(`${r},${c}`);
          return (
            <div
              key={`${r}-${c}`}
              style={{
                width: size,
                height: size,
                borderRadius: 3,
                background: filled ? color : "transparent",
                boxShadow: filled ? "inset 0 0 0 1px rgba(255,255,255,0.25)" : "none",
              }}
            />
          );
        })
      )}
    </div>
  );
}

/* ============================================================
   PUZZLE SCREEN
   ============================================================ */

function PuzzleScreen({ level, onSolved, onBack, sound }) {
  const pieceLetters = useMemo(() => Object.keys(level.solution), [level]);
  const regionSet = useMemo(
    () => new Set(level.region.map(([r, c]) => `${r},${c}`)),
    [level]
  );

  const makePieces = useCallback(
    () =>
      pieceLetters.map((letter) => {
        const orientations = getOrientations(PENTOMINOES[letter]);
        return {
          id: letter,
          letter,
          orientations,
          orientIndex: 0,
          placed: false,
          cells: null,
        };
      }),
    [pieceLetters]
  );

  const [pieces, setPieces] = useState(makePieces);
  const [board, setBoard] = useState(() =>
    Array.from({ length: level.h }, () => Array(level.w).fill(null))
  );
  const [placementOrder, setPlacementOrder] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [drag, setDrag] = useState(null); // {id, x, y}
  const [hover, setHover] = useState(null); // {r,c,valid}
  const [hintStage, setHintStage] = useState(0);
  const [hintMsg, setHintMsg] = useState("");
  const [solved, setSolved] = useState(false);

  const boardRef = useRef(null);

  const cellPx = useMemo(
    () => Math.max(24, Math.min(56, Math.floor(320 / level.w), Math.floor(300 / level.h))),
    [level]
  );

  const reset = useCallback(() => {
    setPieces(makePieces());
    setBoard(Array.from({ length: level.h }, () => Array(level.w).fill(null)));
    setPlacementOrder([]);
    setSelectedId(null);
    setDrag(null);
    setHover(null);
    setHintStage(0);
    setHintMsg("");
    setSolved(false);
  }, [makePieces, level]);

  useEffect(() => { reset(); }, [level.id]); // eslint-disable-line

  const filledCount = board.flat().filter((v) => v !== null).length;
  const totalCells = level.region.length;

  useEffect(() => {
    if (filledCount === totalCells && !solved) {
      setSolved(true);
      sound.success();
    }
  }, [filledCount, totalCells, solved, sound]);

  const currentCellsFor = (piece) => piece.orientations[piece.orientIndex % piece.orientations.length];

  const canPlace = (cells, originR, originC, boardArr) => {
    for (const [dr, dc] of cells) {
      const r = originR + dr, c = originC + dc;
      if (r < 0 || r >= level.h || c < 0 || c >= level.w) return false;
      if (!regionSet.has(`${r},${c}`)) return false;
      if (boardArr[r][c] !== null) return false;
    }
    return true;
  };

  const commitPlacement = (piece, originR, originC) => {
    const cells = currentCellsFor(piece);
    setBoard((prev) => {
      const next = prev.map((row) => row.slice());
      for (const [dr, dc] of cells) next[originR + dr][originC + dc] = piece.id;
      return next;
    });
    setPieces((prev) =>
      prev.map((p) =>
        p.id === piece.id ? { ...p, placed: true, cells, origin: [originR, originC] } : p
      )
    );
    setPlacementOrder((prev) => [...prev, piece.id]);
    sound.snap();
  };

  const removePiece = (id) => {
    setBoard((prev) => prev.map((row) => row.map((v) => (v === id ? null : v))));
    setPieces((prev) => prev.map((p) => (p.id === id ? { ...p, placed: false, cells: null, origin: null } : p)));
    setPlacementOrder((prev) => prev.filter((x) => x !== id));
  };

  // ---- pointer drag handlers ----
  const startDrag = (piece, e) => {
    if (piece.placed) return;
    e.preventDefault();
    sound.click();
    setSelectedId(piece.id);
    setDrag({ id: piece.id, x: e.clientX, y: e.clientY });
  };

  useEffect(() => {
    if (!drag) return;
    const move = (e) => {
      setDrag((d) => (d ? { ...d, x: e.clientX, y: e.clientY } : d));
      const el = boardRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const piece = pieces.find((p) => p.id === drag.id);
      if (!piece) return;
      const cells = currentCellsFor(piece);
      const { rows, cols } = bounds(cells);
      const rawC = Math.floor((e.clientX - rect.left) / cellPx) - Math.floor(cols / 2);
      const rawR = Math.floor((e.clientY - rect.top) / cellPx) - Math.floor(rows / 2);
      const inside =
        e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom;
      if (!inside) { setHover(null); return; }
      const valid = canPlace(cells, rawR, rawC, board);
      setHover({ r: rawR, c: rawC, valid, cells });
    };
    const up = () => {
      setDrag((d) => {
        if (d) {
          const piece = pieces.find((p) => p.id === d.id);
          setHover((h) => {
            if (piece && h && h.valid) {
              commitPlacement(piece, h.r, h.c);
            } else if (h && !h.valid) {
              sound.invalid();
            }
            return null;
          });
        }
        return null;
      });
    };
    const ctx = (e) => {
      e.preventDefault();
      setPieces((prev) =>
        prev.map((p) => (p.id === drag.id ? { ...p, orientIndex: p.orientIndex + 1 } : p))
      );
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("contextmenu", ctx);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("contextmenu", ctx);
    };
  }, [drag, pieces, board, cellPx]); // eslint-disable-line

  const rotateSelected = () => {
    if (!selectedId) return;
    const piece = pieces.find((p) => p.id === selectedId);
    if (!piece || piece.placed) return;
    sound.click();
    setPieces((prev) =>
      prev.map((p) => (p.id === selectedId ? { ...p, orientIndex: p.orientIndex + 1 } : p))
    );
  };

  const undo = () => {
    if (placementOrder.length === 0) return;
    const last = placementOrder[placementOrder.length - 1];
    removePiece(last);
    sound.click();
  };

  const hint = () => {
    sound.click();
    if (hintStage === 0) {
      setHintMsg("Try starting from a corner — corners have the fewest possible neighbours.");
      setHintStage(1);
    } else if (hintStage === 1) {
      const unplaced = pieces.find((p) => !p.placed);
      if (unplaced) {
        const [r, c] = level.solution[unplaced.letter][0];
        setHintMsg(`Look closely at the cell in row ${r + 1}, column ${c + 1} — a piece belongs there.`);
      }
      setHintStage(2);
    } else if (hintStage === 2) {
      const unplaced = pieces.filter((p) => !p.placed);
      const fit = unplaced.find((p) => {
        const cells = level.solution[p.letter];
        return cells.every(([r, c]) => board[r][c] === null);
      });
      if (fit) {
        const cells = level.solution[fit.letter];
        setBoard((prev) => {
          const next = prev.map((row) => row.slice());
          for (const [r, c] of cells) next[r][c] = fit.id;
          return next;
        });
        setPieces((prev) =>
          prev.map((p) => (p.id === fit.id ? { ...p, placed: true, cells, origin: cells[0] } : p))
        );
        setPlacementOrder((prev) => [...prev, fit.id]);
        setHintMsg(`I placed the ${fit.letter} piece for you — the rest is up to you!`);
        sound.snap();
      } else {
        setHintMsg("Clear a piece or two and try this hint again.");
      }
      setHintStage(3);
    } else {
      setHintMsg("No more hints for this puzzle — you've got this.");
    }
  };

  const dragPiece = drag ? pieces.find((p) => p.id === drag.id) : null;

  return (
    <div className="flex flex-col items-center gap-4 w-full" style={{ touchAction: solved ? "auto" : "none" }}>
      <div className="flex items-center justify-between w-full max-w-md">
        <button
          onClick={onBack}
          className="flex items-center gap-1 text-sm px-3 py-2 rounded-xl"
          style={{ background: "rgba(255,255,255,0.08)", color: "#EAF4EC" }}
        >
          <ArrowLeft size={16} /> Map
        </button>
        <div className="text-center">
          <div className="text-xs tracking-widest uppercase" style={{ color: "#9FB8A8" }}>
            Level {level.id}
          </div>
          <div className="text-lg font-semibold" style={{ color: "#EAF4EC", fontFamily: "Georgia, serif" }}>
            {level.icon} {level.name}
          </div>
        </div>
        <div style={{ width: 64 }} />
      </div>

      {/* board — only silhouette cells are visible/interactive; the rest of the
          bounding grid is transparent so the board reads as the object's outline */}
      <div
        ref={boardRef}
        className="relative rounded-2xl"
        style={{
          width: level.w * cellPx,
          height: level.h * cellPx,
          filter: solved ? "drop-shadow(0 0 22px rgba(124,255,178,0.65))" : "none",
          transition: "filter 0.4s ease",
        }}
      >
        <div
          style={{
            position: "absolute", inset: 0, display: "grid",
            gridTemplateColumns: `repeat(${level.w}, ${cellPx}px)`,
            gridTemplateRows: `repeat(${level.h}, ${cellPx}px)`,
          }}
        >
          {board.map((row, r) =>
            row.map((val, c) => {
              const inRegion = regionSet.has(`${r},${c}`);
              if (!inRegion) {
                return <div key={`${r}-${c}`} style={{ width: cellPx, height: cellPx }} />;
              }
              return (
                <div
                  key={`${r}-${c}`}
                  onClick={() => val && removePiece(val)}
                  style={{
                    width: cellPx, height: cellPx,
                    border: "1px solid rgba(124,255,178,0.18)",
                    background: val ? PIECE_COLORS[val] : "rgba(255,255,255,0.05)",
                    boxShadow: val ? "inset 0 0 0 2px rgba(255,255,255,0.25)" : "none",
                    cursor: val ? "pointer" : "default",
                    transition: "background 0.15s ease",
                  }}
                />
              );
            })
          )}
        </div>
        {/* ghost overlay */}
        {hover &&
          hover.cells.map(([dr, dc], i) => {
            const r = hover.r + dr, c = hover.c + dc;
            if (r < 0 || r >= level.h || c < 0 || c >= level.w) return null;
            return (
              <div
                key={i}
                style={{
                  position: "absolute",
                  left: c * cellPx, top: r * cellPx,
                  width: cellPx, height: cellPx,
                  background: hover.valid ? "rgba(124,255,178,0.55)" : "rgba(255,90,90,0.5)",
                  borderRadius: 4,
                  pointerEvents: "none",
                }}
              />
            );
          })}

        {solved && (
          <div
            className="absolute inset-0 flex items-center justify-center rounded-2xl"
            style={{ background: "rgba(10,20,14,0.55)", backdropFilter: "blur(2px)" }}
          >
            <div className="text-4xl animate-bounce">{level.icon}</div>
          </div>
        )}
      </div>

      {/* floating dragged piece */}
      {drag && dragPiece && !solved && (
        <div
          style={{
            position: "fixed", left: drag.x, top: drag.y,
            transform: "translate(-50%,-50%)", pointerEvents: "none", zIndex: 50, opacity: 0.85,
          }}
        >
          <PentominoGlyph
            letter={dragPiece.letter}
            cells={currentCellsFor(dragPiece)}
            size={cellPx}
            color={PIECE_COLORS[dragPiece.letter]}
          />
        </div>
      )}

      {/* toolbar */}
      {!solved && (
        <div className="flex items-center gap-2 flex-wrap justify-center">
          <ToolButton icon={<RotateCw size={16} />} label="Rotate" onClick={rotateSelected} />
          <ToolButton icon={<Undo2 size={16} />} label="Undo" onClick={undo} />
          <ToolButton icon={<RefreshCw size={16} />} label="Restart" onClick={reset} />
          <ToolButton icon={<Lightbulb size={16} />} label="Hint" onClick={hint} />
        </div>
      )}
      {hintMsg && !solved && (
        <div
          className="text-sm text-center max-w-sm px-4 py-2 rounded-xl"
          style={{ background: "rgba(255,184,77,0.12)", color: "#FFD98E" }}
        >
          {hintMsg}
        </div>
      )}

      {/* tray */}
      {!solved && (
        <div className="w-full max-w-md">
          <div className="text-xs uppercase tracking-widest mb-2 text-center" style={{ color: "#9FB8A8" }}>
            Pieces — right-click or Rotate to turn
          </div>
          <div
            className="flex gap-3 overflow-x-auto px-2 py-3 rounded-2xl justify-center flex-wrap"
            style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)" }}
          >
            {pieces.filter((p) => !p.placed).map((p) => (
              <div
                key={p.id}
                onPointerDown={(e) => startDrag(p, e)}
                onClick={() => setSelectedId(p.id)}
                style={{
                  padding: 6, borderRadius: 10, cursor: "grab", touchAction: "none",
                  background: selectedId === p.id ? "rgba(124,255,178,0.15)" : "transparent",
                  boxShadow: selectedId === p.id ? "0 0 0 1px rgba(124,255,178,0.5)" : "none",
                }}
              >
                <PentominoGlyph
                  letter={p.letter}
                  cells={currentCellsFor(p)}
                  size={14}
                  color={PIECE_COLORS[p.letter]}
                />
              </div>
            ))}
            {pieces.every((p) => p.placed) && (
              <div className="text-sm py-2" style={{ color: "#9FB8A8" }}>All pieces placed…</div>
            )}
          </div>
        </div>
      )}

      {solved && (
        <RewardPanel level={level} onContinue={() => onSolved(level.id)} sound={sound} />
      )}
    </div>
  );
}

function ToolButton({ icon, label, onClick }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-1.5 text-sm px-3 py-2 rounded-xl"
      style={{ background: "rgba(255,255,255,0.08)", color: "#EAF4EC" }}
    >
      {icon} {label}
    </button>
  );
}

function RewardPanel({ level, onContinue, sound }) {
  useEffect(() => {
    sound.unlock();
  }, []); // eslint-disable-line

  const confetti = useMemo(
    () =>
      Array.from({ length: 24 }).map((_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 0.6,
        color: Object.values(PIECE_COLORS)[i % 12],
        dur: 1.4 + Math.random() * 1,
      })),
    []
  );

  return (
    <div
      className="relative w-full max-w-md rounded-2xl p-6 text-center overflow-hidden"
      style={{
        background: "rgba(255,255,255,0.06)",
        border: "1px solid rgba(124,255,178,0.4)",
        boxShadow: "0 0 40px rgba(124,255,178,0.25)",
      }}
    >
      {confetti.map((c, i) => (
        <div
          key={i}
          className="ss-confetti"
          style={{
            left: `${c.left}%`, background: c.color,
            animationDelay: `${c.delay}s`, animationDuration: `${c.dur}s`,
          }}
        />
      ))}
      <div className="text-xs uppercase tracking-widest" style={{ color: "#7CFFB2" }}>
        Level Complete
      </div>
      <div className="text-3xl my-2">{level.icon}</div>
      <div className="text-xl font-semibold" style={{ color: "#EAF4EC", fontFamily: "Georgia, serif" }}>
        {level.name} Restored
      </div>
      <p className="text-sm mt-2" style={{ color: "#9FB8A8" }}>{level.desc}</p>
      <div
        className="inline-flex items-center gap-1.5 text-xs mt-3 px-3 py-1.5 rounded-full"
        style={{ background: "rgba(255,184,77,0.15)", color: "#FFD98E" }}
      >
        <Sparkles size={13} /> New piece added to your Shape Atlas
      </div>
      <div>
        <button
          onClick={onContinue}
          className="mt-5 px-5 py-2.5 rounded-xl text-sm font-medium"
          style={{ background: "#7CFFB2", color: "#0f1a14" }}
        >
          Continue
        </button>
      </div>
    </div>
  );
}

/* ============================================================
   WORLD MAP
   ============================================================ */

const NODE_POS = [
  { x: 18, y: 6 }, { x: 62, y: 13 }, { x: 28, y: 23 }, { x: 72, y: 31 },
  { x: 24, y: 42 }, { x: 68, y: 51 }, { x: 22, y: 62 }, { x: 66, y: 72 },
  { x: 28, y: 84 }, { x: 58, y: 95 },
];

function WorldMap({ completed, onSelect, onAtlas, muted, onToggleMute }) {
  const points = NODE_POS.map((p) => `${p.x},${p.y}`).join(" ");
  return (
    <div className="w-full max-w-md flex flex-col items-center gap-4">
      <div className="flex items-center justify-between w-full">
        <div>
          <div className="text-2xl font-semibold" style={{ color: "#EAF4EC", fontFamily: "Georgia, serif" }}>
            🌲 ShapeScape
          </div>
          <div className="text-xs" style={{ color: "#9FB8A8" }}>The Forest of Shapes</div>
        </div>
        <div className="flex gap-2">
          <button onClick={onToggleMute} className="p-2 rounded-xl" style={{ background: "rgba(255,255,255,0.08)" }}>
            {muted ? <VolumeX size={16} color="#EAF4EC" /> : <Volume2 size={16} color="#EAF4EC" />}
          </button>
          <button onClick={onAtlas} className="p-2 rounded-xl flex items-center gap-1.5 px-3 text-sm"
            style={{ background: "rgba(255,255,255,0.08)", color: "#EAF4EC" }}>
            <BookOpen size={16} /> Atlas
          </button>
        </div>
      </div>

      <div className="relative w-full rounded-2xl" style={{ height: 460, background: "radial-gradient(circle at 50% 0%, rgba(124,255,178,0.06), transparent 60%)" }}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full">
          <polyline
            points={points}
            fill="none"
            stroke="rgba(124,255,178,0.25)"
            strokeWidth="0.8"
            strokeDasharray="2 2"
          />
        </svg>
        {LEVELS.map((lvl, i) => {
          const pos = NODE_POS[i];
          const unlocked = lvl.id === 1 || completed.has(lvl.id - 1);
          const done = completed.has(lvl.id);
          const current = unlocked && !done;
          return (
            <button
              key={lvl.id}
              disabled={!unlocked}
              onClick={() => unlocked && onSelect(lvl.id)}
              className="absolute flex flex-col items-center"
              style={{
                left: `${pos.x}%`, top: `${pos.y}%`, transform: "translate(-50%,-50%)",
                cursor: unlocked ? "pointer" : "not-allowed",
              }}
            >
              <div
                className={current ? "ss-pulse" : ""}
                style={{
                  width: 46, height: 46, borderRadius: 999, display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 20,
                  background: done
                    ? "linear-gradient(135deg, rgba(124,255,178,0.9), rgba(124,255,178,0.5))"
                    : unlocked
                    ? "rgba(255,255,255,0.12)"
                    : "rgba(255,255,255,0.04)",
                  border: current ? "2px solid #7CFFB2" : "2px solid rgba(255,255,255,0.15)",
                  boxShadow: done ? "0 0 18px rgba(124,255,178,0.5)" : "none",
                  filter: unlocked ? "none" : "grayscale(1)",
                  opacity: unlocked ? 1 : 0.45,
                }}
              >
                {unlocked ? (done ? <Check size={20} color="#0f1a14" /> : lvl.icon) : <Lock size={16} color="#9FB8A8" />}
              </div>
              <div className="text-[10px] mt-1" style={{ color: "#9FB8A8" }}>{lvl.name}</div>
            </button>
          );
        })}
      </div>

      <div className="w-full text-center text-xs" style={{ color: "#9FB8A8" }}>
        {completed.size} / 10 objects restored
      </div>
    </div>
  );
}

/* ============================================================
   SHAPE ATLAS
   ============================================================ */

function Atlas({ completed, onBack }) {
  return (
    <div className="w-full max-w-md flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <button onClick={onBack} className="flex items-center gap-1 text-sm px-3 py-2 rounded-xl"
          style={{ background: "rgba(255,255,255,0.08)", color: "#EAF4EC" }}>
          <ArrowLeft size={16} /> Map
        </button>
        <div className="text-lg font-semibold" style={{ color: "#EAF4EC", fontFamily: "Georgia, serif" }}>
          Shape Atlas
        </div>
        <div style={{ width: 64 }} />
      </div>
      <div className="w-full h-2 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.08)" }}>
        <div
          className="h-full"
          style={{ width: `${(completed.size / 10) * 100}%`, background: "#7CFFB2", transition: "width 0.5s ease" }}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        {LEVELS.map((lvl) => {
          const done = completed.has(lvl.id);
          return (
            <div
              key={lvl.id}
              className="rounded-2xl p-4 flex flex-col items-center text-center gap-1"
              style={{
                background: done ? "rgba(124,255,178,0.08)" : "rgba(255,255,255,0.03)",
                border: done ? "1px solid rgba(124,255,178,0.4)" : "1px solid rgba(255,255,255,0.06)",
              }}
            >
              <div className="text-3xl" style={{ filter: done ? "none" : "grayscale(1) opacity(0.35)" }}>
                {lvl.icon}
              </div>
              <div className="text-sm font-medium" style={{ color: done ? "#EAF4EC" : "#5b6d63" }}>
                {done ? lvl.name : "???"}
              </div>
              <div className="text-[11px]" style={{ color: "#9FB8A8" }}>
                {done ? lvl.desc : "Restore this to reveal its page."}
              </div>
              {done && (
                <div className="text-[10px] mt-1 px-2 py-0.5 rounded-full" style={{ background: "rgba(124,255,178,0.15)", color: "#7CFFB2" }}>
                  Completion Badge ✓
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ============================================================
   FINALE
   ============================================================ */

function Finale({ onReplay }) {
  return (
    <div className="w-full max-w-md flex flex-col items-center gap-5 text-center py-6">
      <div className="relative w-full rounded-2xl overflow-hidden" style={{ height: 260, background: "linear-gradient(180deg, #16241c, #0c1712)" }}>
        <div className="ss-river" />
        <div className="ss-tree" style={{ left: "20%" }}>🌳</div>
        <div className="ss-tree" style={{ left: "45%", animationDelay: "0.3s" }}>🌲</div>
        <div className="ss-tree" style={{ left: "70%", animationDelay: "0.6s" }}>🌳</div>
        <div className="ss-bird">🐦</div>
        <div className="ss-fox">🦊</div>
        <div className="ss-deer">🦌</div>
      </div>
      <Sparkles size={28} color="#7CFFB2" />
      <div className="text-2xl font-semibold" style={{ color: "#EAF4EC", fontFamily: "Georgia, serif" }}>
        The Forest Lives Again
      </div>
      <div className="text-sm" style={{ color: "#9FB8A8" }}>100% Forest Restored — Congratulations!</div>
      <button
        onClick={onReplay}
        className="px-5 py-2.5 rounded-xl text-sm font-medium"
        style={{ background: "#7CFFB2", color: "#0f1a14" }}
      >
        Play Again
      </button>
    </div>
  );
}

/* ============================================================
   ROOT APP
   ============================================================ */

export default function ShapeScape() {
  const [screen, setScreen] = useState("map"); // map | puzzle | atlas | finale
  const [currentLevelId, setCurrentLevelId] = useState(1);
  const [completed, setCompleted] = useState(new Set());
  const [muted, setMuted] = useState(false);
  const sound = useSound(muted);

  const level = LEVELS.find((l) => l.id === currentLevelId);

  const selectLevel = (id) => {
    const lvl = LEVELS.find((l) => l.id === id);
    if (lvl.finale) {
      if (completed.size >= 9) setScreen("finale");
      return;
    }
    setCurrentLevelId(id);
    setScreen("puzzle");
  };

  const handleSolved = (id) => {
    setCompleted((prev) => new Set(prev).add(id));
    setScreen("map");
  };

  return (
    <div
      className="w-full min-h-full flex flex-col items-center py-6 px-4"
      style={{
        background: "radial-gradient(circle at 20% 0%, #1a2b1f 0%, #0f1a14 55%, #0a120d 100%)",
        fontFamily: "system-ui, -apple-system, sans-serif",
        minHeight: 640,
      }}
    >
      <style>{`
        @keyframes ss-pulse { 0%,100% { box-shadow: 0 0 0 0 rgba(124,255,178,0.5);} 50% { box-shadow: 0 0 0 8px rgba(124,255,178,0);} }
        .ss-pulse { animation: ss-pulse 1.8s ease-in-out infinite; }
        @keyframes ss-fall { 0% { transform: translateY(-10px) rotate(0deg); opacity: 1; } 100% { transform: translateY(220px) rotate(360deg); opacity: 0; } }
        .ss-confetti { position: absolute; top: 0; width: 6px; height: 6px; border-radius: 2px; animation-name: ss-fall; animation-timing-function: ease-in; animation-fill-mode: forwards; }
        @keyframes ss-flow { 0% { background-position: 0 0; } 100% { background-position: 120px 0; } }
        .ss-river { position: absolute; bottom: 0; left: 0; right: 0; height: 40px;
          background: repeating-linear-gradient(90deg, rgba(78,168,222,0.35) 0 20px, rgba(78,168,222,0.15) 20px 40px);
          animation: ss-flow 3s linear infinite; }
        @keyframes ss-grow { 0% { transform: scale(0); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }
        .ss-tree { position: absolute; bottom: 32px; font-size: 40px; transform-origin: bottom center; animation: ss-grow 1s ease-out both; }
        @keyframes ss-fly { 0% { transform: translate(-20px, 40px); } 50% { transform: translate(140px, 10px); } 100% { transform: translate(300px, 40px); } }
        .ss-bird { position: absolute; top: 20px; font-size: 22px; animation: ss-fly 6s ease-in-out infinite; }
        @keyframes ss-appear { 0%,60% { opacity: 0; transform: translateX(-10px);} 100% { opacity: 1; transform: translateX(0);} }
        .ss-fox { position: absolute; bottom: 36px; left: 60%; font-size: 26px; animation: ss-appear 2.5s ease-out both 0.8s; }
        .ss-deer { position: absolute; bottom: 36px; left: 15%; font-size: 28px; animation: ss-appear 2.5s ease-out both 1.4s; }
      `}</style>

      {screen === "map" && (
        <WorldMap
          completed={completed}
          onSelect={selectLevel}
          onAtlas={() => setScreen("atlas")}
          muted={muted}
          onToggleMute={() => setMuted((m) => !m)}
        />
      )}
      {screen === "puzzle" && level && (
        <PuzzleScreen
          level={level}
          onSolved={handleSolved}
          onBack={() => setScreen("map")}
          sound={sound}
        />
      )}
      {screen === "atlas" && <Atlas completed={completed} onBack={() => setScreen("map")} />}
      {screen === "finale" && <Finale onReplay={() => { setCompleted(new Set()); setScreen("map"); }} />}
    </div>
  );
}

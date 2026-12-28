import { useEffect, useState } from "react";

import { Target, Undo2 } from "lucide-react";
import { toast } from "sonner";

import { track } from "@/lib/analytics";
import { deleteCookie, getCookie, setCookie } from "@/lib/cookies";
import { haptic, hapticForBall } from "@/lib/haptics";
import { currentOver, inningsTotals, teamMilestones } from "@/lib/scoring";
import { parseLegacyType } from "@/lib/scoring/legacy";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import ScoreButtons, { type ScoreInput } from "../score-buttons";
import FooterSummary from "../stats/footer-summary";

import { type BallView } from "./ball-summary";
import DangerActions from "./danger-actions";
import { MILESTONE_TOAST_ID, showMilestones } from "./milestone-toasts";
import ScoreDisplay, { ThisOver } from "./score-display";

const STORAGE_KEY = "bbb:instant-balls";

/** Loads saved balls, migrating the old string format kept in the "balls" cookie. */
function loadBalls(): BallView[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved) as BallView[];
  } catch {
    // ignore corrupt data
  }
  const legacy = getCookie("balls");
  if (!legacy) return [];
  try {
    const parsed = (JSON.parse(String(legacy)) as string[]).flatMap((t) => {
      try {
        return [parseLegacyType(t, "-")];
      } catch {
        return [];
      }
    });
    saveBalls(parsed);
    deleteCookie("balls");
    return parsed;
  } catch {
    return [];
  }
}

function saveBalls(balls: BallView[]) {
  try {
    if (balls.length) localStorage.setItem(STORAGE_KEY, JSON.stringify(balls));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // storage unavailable: scoring still works for this session
  }
}

function ScorerLayout() {
  const [balls, setBalls] = useState<BallView[]>([]);
  const [target, setTarget] = useState<number | null>(null);
  const [totalOvers, setTotalOvers] = useState<number | null>(null);
  const [showChaseSetup, setShowChaseSetup] = useState(false);
  const [targetInput, setTargetInput] = useState("");
  const [oversInput, setOversInput] = useState("");

  const { runs, legalBalls: totalBalls, wickets, extras, runRate } = inningsTotals(balls);
  const chaseMode = target !== null && totalOvers !== null;

  useEffect(() => {
    setBalls(loadBalls());
    const savedTarget = getCookie("chase_target");
    const savedOvers = getCookie("chase_overs");
    if (savedTarget && savedOvers) {
      setTarget(Number(savedTarget));
      setTotalOvers(Number(savedOvers));
    }
  }, []);

  function update(next: BallView[]) {
    setBalls(next);
    saveBalls(next);
  }

  /** Records a new ball, with a buzz and any milestone it brings up. */
  function add(ball: BallView) {
    const next = [...balls, ball];
    if (!balls.length) track("instant_scoring_started", { chasing: chaseMode });
    update(next);
    const events = teamMilestones(next, {
      anonymous: true,
      target: chaseMode ? target : null,
      maxBalls: chaseMode ? totalOvers * 6 : null,
    });
    haptic(hapticForBall(ball, events.some((e) => e.tone === "celebrate" && e.priority >= 45)));
    if (events.length) showMilestones(events);
  }

  function handleScore({ runs, extra }: ScoreInput) {
    add({ runs, extra: extra ?? null, wicket: null });
  }

  function handleOut() {
    add({ runs: 0, extra: null, wicket: { kind: "BOWLED", playerOutId: "-" } });
  }

  const handleUndo = () => {
    toast.dismiss(MILESTONE_TOAST_ID);
    update(balls.slice(0, -1));
  };

  const chaseValid = Number(targetInput) > 0 && Number(oversInput) > 0;

  const handleSetChase = () => {
    if (!chaseValid) {
      toast.error("Enter a target and overs greater than 0");
      return;
    }
    const t = Number(targetInput);
    const o = Number(oversInput);
    setTarget(t);
    setTotalOvers(o);
    setCookie("chase_target", String(t));
    setCookie("chase_overs", String(o));
    track("instant_target_set", { target: t, overs: o });
    setShowChaseSetup(false);
  };

  const handleClearChase = () => {
    setTarget(null);
    setTotalOvers(null);
    setTargetInput("");
    setOversInput("");
    deleteCookie("chase_target");
    deleteCookie("chase_overs");
    setShowChaseSetup(false);
  };

  return (
    <div className="flex w-full justify-center p-3 md:p-6">
      <Card className="flex flex-col gap-2 max-sm:w-full max-sm:border-0 max-sm:bg-transparent max-sm:shadow-none sm:w-[26rem] sm:p-4">
        <header className="flex items-center justify-between gap-2">
          <Button
            size="sm"
            variant={chaseMode ? "default" : "secondary"}
            onClick={() => {
              if (chaseMode) {
                setTargetInput(String(target));
                setOversInput(String(totalOvers));
              }
              setShowChaseSetup(true);
            }}
            className="h-9 gap-1.5"
          >
            <Target className="size-4" />
            {chaseMode ? `Chasing ${target} in ${totalOvers} ov` : "Set target"}
          </Button>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" className="h-9 gap-1.5" disabled={!balls.length} onClick={handleUndo}>
              <Undo2 className="size-4" />
              Undo
            </Button>
            <DangerActions
              handleRestart={() => {
                toast.dismiss(MILESTONE_TOAST_ID);
                track("instant_scoring_restarted", { balls: balls.length });
                update([]);
              }}
              backLink="/"
              backLabel="Back to home"
              handleUndo={handleUndo}
              showHaptics
            />
          </div>
        </header>

        <Dialog open={showChaseSetup} onOpenChange={setShowChaseSetup}>
          <DialogContent>
            <DialogHeader className="text-left">
              <DialogTitle>Chase a target</DialogTitle>
              <DialogDescription>Shows the runs needed and the required run rate as you score.</DialogDescription>
            </DialogHeader>
            <form
              className="grid grid-cols-2 gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                handleSetChase();
              }}
            >
              <div className="space-y-1.5">
                <Label htmlFor="chase-target">Target (runs)</Label>
                <Input
                  id="chase-target"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  placeholder="e.g. 120"
                  value={targetInput}
                  onChange={(e) => setTargetInput(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="chase-overs">Overs</Label>
                <Input
                  id="chase-overs"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  placeholder="e.g. 10"
                  value={oversInput}
                  onChange={(e) => setOversInput(e.target.value)}
                />
              </div>
              <button type="submit" hidden />
            </form>
            <DialogFooter className="flex-row gap-2 sm:justify-between">
              {chaseMode && (
                <Button variant="secondary" onClick={handleClearChase} className="w-full">
                  Clear target
                </Button>
              )}
              <Button onClick={handleSetChase} className="w-full">
                {chaseMode ? "Update" : "Set target"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <ScoreDisplay
          runs={runs}
          wickets={wickets}
          totalBalls={totalBalls}
          maxBalls={chaseMode ? totalOvers * 6 : undefined}
          runRate={runRate}
          chase={
            chaseMode
              ? { target, runsNeeded: target - runs, ballsRemaining: Math.max(totalOvers * 6 - totalBalls, 0) }
              : null
          }
        >
          <ThisOver balls={currentOver(balls)} />
        </ScoreDisplay>

        <FooterSummary extras={extras.total} runRate={runRate} balls={balls} />

        <ScoreButtons onScore={handleScore} onWicket={handleOut} />
      </Card>
    </div>
  );
}

export default ScorerLayout;

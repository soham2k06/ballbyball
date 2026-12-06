import Link from "next/link";
import { useSearchParams } from "next/navigation";

import { Edit, Eye, MoreHorizontal, Play, Trash2 } from "lucide-react";

import { matchSetup } from "@/lib/hooks/use-scorer";
import { oversStr, replay, resultOf } from "@/lib/scoring";
import { UpdateMatchSchema } from "@/lib/validation/match";
import { MatchExtended } from "@/types";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TypographyP } from "@/components/ui/typography";

type Team = { teams: { id: string }[] };

interface MatchProps {
  match: MatchExtended;
  // eslint-disable-next-line no-unused-vars
  setMatchToDelete: (matchId: string) => void;
  // eslint-disable-next-line no-unused-vars
  setMatchToUpdate: (match: (UpdateMatchSchema & Team) | undefined) => void;
}

function MatchCard({ match, setMatchToDelete, setMatchToUpdate }: MatchProps) {
  const searchParams = useSearchParams();
  const userRef = searchParams.get("user");

  const matchToUpdateVar = {
    ...match,
    teamIds: match.teams.map((team) => team.id),
  };

  const state = match.teams.length === 2 ? replay(matchSetup(match), match.ballEvents) : null;
  const result = state ? resultOf(state, match.hasEnded) : null;

  return (
    <Card className="relative flex flex-col justify-between">
      <CardHeader className="flex-row items-center justify-between gap-1 space-y-0">
        <CardTitle className="text-lg">{match.name}</CardTitle>
        <div className="flex items-center gap-2">
          <Button asChild size="icon">
            <Link
              href={`/match/${match.id}${userRef ? `?user=${userRef}` : ""}`}
            >
              {!match.hasEnded && !userRef ? (
                <Play className="size-4" />
              ) : (
                <Eye className="size-4" />
              )}
            </Link>
          </Button>

          {!userRef && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="icon" variant="ghost">
                  <MoreHorizontal size={20} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  className="gap-2 font-medium"
                  onClick={() => setMatchToUpdate(matchToUpdateVar)}
                >
                  <Edit size={16} /> Edit
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="gap-2 font-medium"
                  onClick={() => setMatchToDelete(match.id)}
                >
                  <Trash2 size={16} /> Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {state?.innings.map((inn) => (
          <TypographyP key={inn.index} className="leading-5 [&:not(:first-child)]:mt-2">
            {inn.battingTeam.name}:{" "}
            {inn.balls.length ? (
              <>
                {inn.runs}/{inn.wickets} ({oversStr(inn.legalBalls)})
              </>
            ) : (
              "Yet to bat"
            )}
          </TypographyP>
        ))}
        {match.hasEnded && result && (
          <CardDescription className="mt-3 pr-16">{result.text}</CardDescription>
        )}
        <CardDescription className="absolute bottom-2 right-2 text-right sm:bottom-3 sm:right-3">
          Started at <br />{" "}
          {Intl.DateTimeFormat("en-IN", {
            dateStyle: "short",
          }).format(new Date(match.createdAt))}
        </CardDescription>
      </CardContent>
    </Card>
  );
}

export default MatchCard;

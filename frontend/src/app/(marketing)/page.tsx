"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CircleHelp, Clock3, Sparkles } from "lucide-react";
import { Icon } from "@/components/ui/icon";
import { getOdds, type Match } from "@/lib/odds-api";

const categories = [
  { name: "Crash", image: "/images/games/aviator.svg", href: "/games/aviator" },
  { name: "Virtuals", image: "/images/wins/virtual.svg", href: "/sports" },
  { name: "Slots", image: "/images/wins/hotpepper.svg", href: "/casino" },
  { name: "Live Casino", image: "/images/wins/blackjack.svg", href: "/casino" },
];

const markets = ["Top Picks", "Today", "Leagues"];

function kickoffLabel(value: string) {
  return new Date(value).toLocaleString("en-KE", {
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getOutcomePrice(match: Match, outcomeName: string) {
  const outcomes = match.bookmakers[0]?.markets.find((market) => market.key === "h2h")?.outcomes;
  return outcomes?.find((outcome) => outcome.name === outcomeName)?.price;
}

function MatchSkeleton() {
  return (
    <div className="card-surface space-y-4 p-4" aria-hidden="true">
      <div className="skeleton h-3 w-2/5 rounded" />
      <div className="skeleton h-4 w-4/5 rounded" />
      <div className="skeleton h-11 w-full rounded-control" />
    </div>
  );
}

export default function HomePage() {
  const [activeCategory, setActiveCategory] = useState("Crash");
  const [activeMarket, setActiveMarket] = useState("Top Picks");
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [selectedOutcomes, setSelectedOutcomes] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    getOdds("soccer_epl")
      .then((data) => {
        if (active) setMatches(data);
      })
      .catch((error: unknown) => {
        console.error("Failed to load home odds:", error);
        if (active) setLoadError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-5 px-4 pb-6 pt-4">
      <section aria-label="Game categories">
        <div className="scrollbar-hide flex snap-x snap-mandatory gap-3 overflow-x-auto">
          {categories.map((category) => (
            <Link
              key={category.name}
              href={category.href}
              onClick={() => setActiveCategory(category.name)}
              className={`flex w-[132px] shrink-0 snap-start items-center gap-2 rounded-card border p-2 transition-colors ${
                activeCategory === category.name
                  ? "border-info bg-info/10"
                  : "border-border bg-surface"
              }`}
            >
              <img
                src={category.image}
                alt=""
                className="h-12 w-12 rounded-xl object-cover"
              />
              <span className="text-sm font-semibold text-text">{category.name}</span>
            </Link>
          ))}
        </div>
      </section>

      <section aria-label="Sports filters" className="scrollbar-hide flex gap-2 overflow-x-auto">
        {markets.map((market) => (
          <button
            key={market}
            type="button"
            onClick={() => setActiveMarket(market)}
            aria-pressed={activeMarket === market}
            className={`shrink-0 rounded-control px-4 py-2 text-sm font-semibold transition-colors ${
              activeMarket === market
                ? "bg-info text-white"
                : "bg-surface-2 text-text-muted"
            }`}
          >
            {market}
          </button>
        ))}
      </section>

      <section className="space-y-3" aria-labelledby="top-matches-title">
        <div className="flex items-center justify-between">
          <h1 id="top-matches-title" className="text-xl font-bold text-text">Top matches</h1>
          <Link href="/sports" className="flex items-center gap-1 text-sm font-semibold text-info">
            All matches <Icon icon={ArrowRight} size="sm" />
          </Link>
        </div>

        {loading ? (
          <div className="space-y-3">
            <MatchSkeleton />
            <MatchSkeleton />
          </div>
        ) : loadError || matches.length === 0 ? (
          <div className="card-surface flex flex-col items-center gap-2 px-4 py-8 text-center">
            <Icon icon={CircleHelp} size="xl" className="text-text-muted" />
            <p className="text-sm text-text-muted">
              {loadError ? "Match odds are temporarily unavailable." : "No upcoming matches right now."}
            </p>
            <Link href="/sports" className="text-sm font-semibold text-info">Browse sports</Link>
          </div>
        ) : (
          matches.slice(0, 5).map((match) => {
            const bookmaker = match.bookmakers[0];
            const marketCount = Math.max(0, (bookmaker?.markets.length ?? 1) - 1);
            const odds = [
              { label: "1", name: match.home_team },
              { label: "X", name: "Draw" },
              { label: "2", name: match.away_team },
            ];

            return (
              <article key={match.id} className="card-surface space-y-3 p-4">
                <div className="flex items-center justify-between gap-2 text-xs text-text-muted">
                  <span className="truncate">{match.sport_title}</span>
                  <span className="flex shrink-0 items-center gap-1">
                    <Icon icon={Clock3} size="xs" />
                    {kickoffLabel(match.commence_time)}
                  </span>
                </div>

                <div className="space-y-2">
                  {[match.home_team, match.away_team].map((team) => (
                    <div key={team} className="flex items-center gap-2 text-sm font-semibold text-text">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface-2 text-[11px] text-text-muted">
                        {team.charAt(0)}
                      </span>
                      <span className="truncate">{team}</span>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {odds.map(({ label, name }) => {
                    const price = getOutcomePrice(match, name);
                    const selected = selectedOutcomes[match.id] === label;
                    return (
                      <button
                        key={label}
                        type="button"
                        disabled={price === undefined}
                        aria-label={`${label} odds ${price?.toFixed(2) ?? "unavailable"}`}
                        aria-pressed={selected}
                        onClick={() =>
                          setSelectedOutcomes((current) => ({ ...current, [match.id]: label }))
                        }
                        className={`flex min-h-11 flex-col items-center justify-center rounded-control transition-colors ${
                          selected
                            ? "bg-primary text-app"
                            : "bg-surface-2 text-text hover:border hover:border-primary"
                        } disabled:cursor-not-allowed disabled:opacity-50`}
                      >
                        <span className={`text-xs ${selected ? "text-app/75" : "text-text-muted"}`}>{label}</span>
                        <span className="text-sm font-semibold tabular-nums text-accent">
                          {price?.toFixed(2) ?? "—"}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <Link
                  href="/sports"
                  className="block text-right text-xs font-semibold text-info"
                >
                  {marketCount > 0 ? `+${marketCount} markets` : "More markets"}
                </Link>
              </article>
            );
          })
        )}
      </section>

      <section className="card-surface border-l-4 border-l-primary p-4">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Icon icon={Sparkles} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">Explore more</p>
            <h2 className="mt-1 text-base font-bold text-text">Find your next game</h2>
            <p className="mt-1 text-sm text-text-muted">
              Browse sports, casino games, and this week&apos;s highlights.
            </p>
            <Link href="/promotions" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-info">
              View highlights <Icon icon={ArrowRight} size="sm" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

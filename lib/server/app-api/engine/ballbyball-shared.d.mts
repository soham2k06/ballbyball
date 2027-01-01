type Nullable<T> = T | null | undefined
declare function KtSingleton<T>(): T & (abstract new() => any);
export declare abstract class Engine {
    static readonly getInstance: () => typeof Engine.$metadata$.type;
    private constructor();
}
export declare namespace Engine {
    /** @deprecated $metadata$ is used for internal purposes, please don't use it in your code, because it can be removed at any moment */
    namespace $metadata$ {
        abstract class type extends KtSingleton<constructor>() {
            private constructor();
        }
        abstract class constructor {
            replay(setup: string, balls: string): string;
            normalizeBalls(balls: string): string;
            result(setup: string, balls: string, hasEnded: boolean): string;
            minOvers(balls: string): number;
            records(matches: string): string;
            highlights(matches: string, limit: number): string;
            bests(matches: string, excludeMatchId: Nullable<string>): string;
            caps(matches: string, excludeMatchId: Nullable<string>): string;
            matchMilestones(setup: string, balls: string, bests: string): string;
            pairs(balls: string): string;
            rivalries(balls: string, names: string): string;
            insights(playerId: string, matches: string): string;
            profile(playerId: string, matches: string): string;
            awards(playerId: string, periods: string): string;
            act(setup: string, data: string, action: string): string;
            milestones(setup: string, balls: string, names: string): string;
            private constructor();
        }
    }
}
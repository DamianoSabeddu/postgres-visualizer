import common from "./common";
import lab from "./lab";
import lesson from "./lesson";
import nav from "./nav";
import roadmap from "./roadmap";
import sqlErrors from "./sqlErrors";
import visualizers from "./visualizers";
import whiteboard from "./whiteboard";

export const itMessages = {
	common,
	nav,
	roadmap,
	lesson,
	whiteboard,
	lab,
	visualizers,
	sqlErrors,
};

type WidenStringLiterals<T> = T extends string
	? string
	: T extends Record<string, unknown>
		? { [K in keyof T]: WidenStringLiterals<T[K]> }
		: T;

export type MessageSchema = WidenStringLiterals<typeof itMessages>;

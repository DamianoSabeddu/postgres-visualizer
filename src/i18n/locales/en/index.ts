import type { MessageSchema } from "../it";
import common from "./common";
import lab from "./lab";
import lesson from "./lesson";
import nav from "./nav";
import roadmap from "./roadmap";
import sqlErrors from "./sqlErrors";
import visualizers from "./visualizers";
import whiteboard from "./whiteboard";

export const enMessages: MessageSchema = {
	common,
	nav,
	roadmap,
	lesson,
	whiteboard,
	lab,
	visualizers,
	sqlErrors,
};

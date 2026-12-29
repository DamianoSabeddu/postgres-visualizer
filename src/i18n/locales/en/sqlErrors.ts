export default {
	ast: {
		emptyQuery: "Enter a SQL query before running.",
		noValidStatement: "No valid SQL statement found.",
		syntaxError: "SQL syntax error: {message}",
	},
	genericFallbackMessage: "Error while executing the query.",
	genericPipelineMessage: "Error while executing the query.",
	unknownSqlStateTitle: "SQLSTATE Error {code}",
	entries: {
		unique23505: {
			headline: "Duplicate value on UNIQUE / PRIMARY KEY constraint",
			tip: "The inserted value already exists in a column protected by PRIMARY KEY or UNIQUE. Use a different value or handle the duplicate with ON CONFLICT.",
		},
		notNull23502: {
			headline: "NULL value not allowed on NOT NULL column",
			tip: "This column is required (NOT NULL): provide an explicit value or make sure the column has a DEFAULT value.",
		},
		check23514: {
			headline: "CHECK constraint condition violated",
			tip: "The inserted value does not satisfy the logical rule defined in the table's CHECK constraint.",
		},
		fkRestrictWithChild: {
			headline: "Referential Integrity: deletion blocked",
			explanation:
				'Operation blocked by Foreign Key (ON DELETE RESTRICT / NO ACTION): the row is still referenced by at least one row in table "{table}". Delete or unlink dependent data first.',
			tip: 'Operation blocked by Foreign Key (ON DELETE RESTRICT / NO ACTION): the row is still referenced by at least one row in table "{table}". Delete or unlink dependent data first.',
		},
		fkRestrictGeneric: {
			headline: "Referential Integrity: deletion blocked",
			explanation:
				"Operation blocked by Foreign Key (ON DELETE RESTRICT / NO ACTION): the row is still referenced by at least one row in a child table. Delete or unlink dependent data first.",
			tip: "Operation blocked by Foreign Key (ON DELETE RESTRICT / NO ACTION): the row is still referenced by at least one row in a child table. Delete or unlink dependent data first.",
		},
		fkMissingParentWithTable: {
			headline: "Referential Integrity: missing parent reference",
			explanation:
				'Operation blocked by Foreign Key (Referential Integrity): the value inserted in the link column does not exist in parent table "{table}". Insert the parent row first (Top-Down order) or use an existing id.',
			tip: 'Operation blocked by Foreign Key (Referential Integrity): the value inserted in the link column does not exist in parent table "{table}". Insert the parent row first (Top-Down order) or use an existing id.',
		},
		fkMissingParentGeneric: {
			headline: "Referential Integrity: missing parent reference",
			explanation:
				"Operation blocked by Foreign Key (Referential Integrity): the value inserted in the link column does not exist in the parent table. Insert the parent row first (Top-Down order) or use an existing id.",
			tip: "Operation blocked by Foreign Key (Referential Integrity): the value inserted in the link column does not exist in the parent table. Insert the parent row first (Top-Down order) or use an existing id.",
		},
		groupByAggInWhere: {
			headline:
				"Blocked at Step 3 (WHERE): aggregate function used before buckets",
			explanation:
				"Execution order error (SQLSTATE 42803): you cannot use an aggregate function (like COUNT, SUM, or AVG) inside WHERE, because WHERE runs at Step 3 on individual rows before GROUP BY creates buckets. Move this condition to the HAVING clause (Step 6).",
			tip: "WHERE filters one row at a time at Step 3, before buckets exist. Move the condition with COUNT, SUM, or AVG into the HAVING clause (Step 6).",
		},
		groupByAggInGroupBy: {
			headline:
				"Blocked at Step 4 (GROUP BY): cannot group by an aggregate function",
			explanation:
				"Grouping error (SQLSTATE 42803): verify that all non-aggregated columns in SELECT appear in GROUP BY and that filters on aggregates are written in HAVING (Step 6), not in WHERE (Step 3).",
			tip: "GROUP BY only accepts single-row columns or expressions to form buckets; calculations like COUNT or SUM are evaluated later (Step 5).",
		},
		groupByMissingCol: {
			headline:
				"Blocked at Step 4 (GROUP BY): non-aggregated column missing from GROUP BY",
			explanation:
				'Grouping error (SQLSTATE 42803): column "{column}" appears in SELECT but is missing from GROUP BY and not inside an aggregate function. Every non-aggregated column must define the buckets in GROUP BY, otherwise PostgreSQL does not know which value to display for the group.',
			tip: "Every column listed in SELECT outside COUNT, SUM, AVG, MIN, or MAX must also appear in GROUP BY to define the buckets.",
		},
		groupByMissingColGeneric: {
			headline:
				"Blocked at Step 4 (GROUP BY): non-aggregated column missing from GROUP BY",
			explanation:
				"Grouping error (SQLSTATE 42803): a column in SELECT is neither listed in GROUP BY nor wrapped in an aggregate function (like COUNT, SUM, or AVG). Every non-aggregated column must define the GROUP BY buckets.",
			tip: "Every column listed in SELECT outside COUNT, SUM, AVG, MIN, or MAX must also appear in GROUP BY to define the buckets.",
		},
		groupByGeneric: {
			headline:
				"Blocked at Step 4 (GROUP BY): non-aggregated column missing from GROUP BY",
			explanation:
				"Grouping error (SQLSTATE 42803): verify that all non-aggregated columns in SELECT appear in GROUP BY and that filters on aggregates are written in HAVING (Step 6), not in WHERE (Step 3).",
			tip: "Every column listed in SELECT outside COUNT, SUM, AVG, MIN, or MAX must also appear in GROUP BY to define the buckets.",
		},
		undefinedColumn: {
			headline: "Column does not exist ({stageTitle})",
			headlineNamed: 'Column "{column}" does not exist ({stageTitle})',
			tip: "Check the exact column name or table prefix (e.g. v.importo, a.nome) in the active schema.",
		},
		undefinedColumnWhere: {
			headline: "Column does not exist ({stageTitle})",
			headlineNamed: 'Column "{column}" does not exist ({stageTitle})',
			tip: "Check the column name used in the WHERE clause (and remember that aliases defined in SELECT do not exist yet at Step 3).",
		},
		undefinedColumnHaving: {
			headline: "Column does not exist ({stageTitle})",
			headlineNamed: 'Column "{column}" does not exist ({stageTitle})',
			tip: "In HAVING use the aggregate expression directly (e.g. COUNT(*) or SUM(importo)), because SELECT aliases are only created at Step 7.",
		},
		undefinedTable: {
			headline: "Table not found ({stageTitle})",
			headlineNamed: 'Table "{table}" does not exist ({stageTitle})',
			tip: "Check the table name in FROM or JOIN (you can inspect available tables in the Schema & Constraints tab).",
		},
		syntax42601: {
			headline: "SQL syntax error: the query cannot be started",
			tip: "PostgreSQL stops before the pipeline if it finds missing commas, unclosed quotes, or clauses out of order (e.g. WHERE must precede GROUP BY, HAVING must precede ORDER BY).",
		},
		typeMismatchAggregate: {
			headline: "Incompatible type or function ({stageTitle})",
			tip: "SUM and AVG require a numeric column (such as importo), not a text column.",
		},
		typeMismatchValue: {
			headline: "Incompatible type or function ({stageTitle})",
			tip: "Check that values compared in the condition match the column data type (text in single quotes, numbers without quotes).",
		},
		genericExecution: {
			headline: "Execution stopped by PostgreSQL",
			tip: "Fix the error reported below and run the query again.",
		},
		genericParse: {
			headline: "SQL parsing error.",
			tip: "Fix the error reported below and run the query again.",
		},
	},
} as const;

export default {
	ast: {
		emptyQuery: "Inserisci una query SQL prima di eseguire.",
		noValidStatement: "Nessuna istruzione SQL valida trovata.",
		syntaxError: "Errore di sintassi SQL: {message}",
	},
	genericFallbackMessage: "Errore durante l’esecuzione della query.",
	genericPipelineMessage: "Errore durante l'esecuzione della query.",
	unknownSqlStateTitle: "Errore SQLSTATE {code}",
	entries: {
		unique23505: {
			headline: "Valore duplicato su vincolo UNIQUE / PRIMARY KEY",
			tip: "Il valore inserito esiste già in una colonna protetta da PRIMARY KEY o UNIQUE. Usa un valore diverso oppure gestisci il duplicato con ON CONFLICT.",
		},
		notNull23502: {
			headline: "Valore NULL non consentito su colonna NOT NULL",
			tip: "Questa colonna è obbligatoria (NOT NULL): assegna un valore esplicito o verifica che la colonna abbia un valore DEFAULT.",
		},
		check23514: {
			headline: "Condizione di controllo CHECK violata",
			tip: "Il valore inserito non rispetta la regola logica definita nel vincolo CHECK della tabella.",
		},
		fkRestrictWithChild: {
			headline: "Integrità Referenziale: eliminazione bloccata",
			explanation:
				'Operazione bloccata dalla Chiave Esterna (ON DELETE RESTRICT / NO ACTION): la riga è ancora collegata ad almeno una riga nella tabella "{table}". Elimina o scollega prima i dati dipendenti.',
			tip: 'Operazione bloccata dalla Chiave Esterna (ON DELETE RESTRICT / NO ACTION): la riga è ancora collegata ad almeno una riga nella tabella "{table}". Elimina o scollega prima i dati dipendenti.',
		},
		fkRestrictGeneric: {
			headline: "Integrità Referenziale: eliminazione bloccata",
			explanation:
				"Operazione bloccata dalla Chiave Esterna (ON DELETE RESTRICT / NO ACTION): la riga è ancora collegata ad almeno una riga in una tabella figlia. Elimina o scollega prima i dati dipendenti.",
			tip: "Operazione bloccata dalla Chiave Esterna (ON DELETE RESTRICT / NO ACTION): la riga è ancora collegata ad almeno una riga in una tabella figlia. Elimina o scollega prima i dati dipendenti.",
		},
		fkMissingParentWithTable: {
			headline: "Integrità Referenziale: riferimento padre inesistente",
			explanation:
				'Operazione bloccata dalla Chiave Esterna (Integrità Referenziale): il valore inserito nella colonna di collegamento non esiste nella tabella padre "{table}". Inserisci prima la riga nella tabella padre (ordine Top-Down) oppure usa un id già esistente.',
			tip: 'Operazione bloccata dalla Chiave Esterna (Integrità Referenziale): il valore inserito nella colonna di collegamento non esiste nella tabella padre "{table}". Inserisci prima la riga nella tabella padre (ordine Top-Down) oppure usa un id già esistente.',
		},
		fkMissingParentGeneric: {
			headline: "Integrità Referenziale: riferimento padre inesistente",
			explanation:
				"Operazione bloccata dalla Chiave Esterna (Integrità Referenziale): il valore inserito nella colonna di collegamento non esiste nella tabella padre. Inserisci prima la riga padre (ordine Top-Down) oppure usa un id esistente.",
			tip: "Operazione bloccata dalla Chiave Esterna (Integrità Referenziale): il valore inserito nella colonna di collegamento non esiste nella tabella padre. Inserisci prima la riga padre (ordine Top-Down) oppure usa un id esistente.",
		},
		groupByAggInWhere: {
			headline:
				"Blocco allo Step 3 (WHERE): funzione di aggregazione usata prima dei bucket",
			explanation:
				"Errore di ordine di esecuzione (SQLSTATE 42803): non puoi usare una funzione di aggregazione (come COUNT, SUM o AVG) dentro WHERE, perché WHERE viene eseguita allo Step 3 sulle singole righe, prima che GROUP BY crei i bucket. Sposta questa condizione nella clausola HAVING (Step 6).",
			tip: "WHERE filtra una riga alla volta allo Step 3, quando i bucket non esistono ancora. Sposta la condizione con COUNT, SUM o AVG nella clausola HAVING (Step 6).",
		},
		groupByAggInGroupBy: {
			headline:
				"Blocco allo Step 4 (GROUP BY): non puoi raggruppare per una funzione di aggregazione",
			explanation:
				"Errore di raggruppamento (SQLSTATE 42803): verifica che tutte le colonne non aggregate della SELECT compaiano nel GROUP BY e che i filtri sulle aggregazioni siano scritti in HAVING (Step 6) e non in WHERE (Step 3).",
			tip: "GROUP BY accetta solo colonne o espressioni di singola riga per formare i bucket; i calcoli come COUNT o SUM vengono valutati dopo (Step 5).",
		},
		groupByMissingCol: {
			headline:
				"Blocco allo Step 4 (GROUP BY): colonna non aggregata mancante nel GROUP BY",
			explanation:
				'Errore di raggruppamento (SQLSTATE 42803): la colonna "{column}" compare nella SELECT ma manca nel GROUP BY e non è dentro una funzione di aggregazione. Ogni colonna non aggregata deve definire i bucket nel GROUP BY, altrimenti PostgreSQL non sa quale valore mostrare per il gruppo.',
			tip: "Ogni colonna elencata nella SELECT fuori da COUNT, SUM, AVG, MIN o MAX deve comparire anche nel GROUP BY per definire i bucket.",
		},
		groupByMissingColGeneric: {
			headline:
				"Blocco allo Step 4 (GROUP BY): colonna non aggregata mancante nel GROUP BY",
			explanation:
				"Errore di raggruppamento (SQLSTATE 42803): una colonna presente nella SELECT non è elencata nel GROUP BY né avvolta in una funzione di aggregazione (come COUNT, SUM o AVG). Ogni colonna non aggregata deve definire i bucket del GROUP BY.",
			tip: "Ogni colonna elencata nella SELECT fuori da COUNT, SUM, AVG, MIN o MAX deve comparire anche nel GROUP BY per definire i bucket.",
		},
		groupByGeneric: {
			headline:
				"Blocco allo Step 4 (GROUP BY): colonna non aggregata mancante nel GROUP BY",
			explanation:
				"Errore di raggruppamento (SQLSTATE 42803): verifica che tutte le colonne non aggregate della SELECT compaiano nel GROUP BY e che i filtri sulle aggregazioni siano scritti in HAVING (Step 6) e non in WHERE (Step 3).",
			tip: "Ogni colonna elencata nella SELECT fuori da COUNT, SUM, AVG, MIN o MAX deve comparire anche nel GROUP BY per definire i bucket.",
		},
		undefinedColumn: {
			headline: "Colonna inesistente ({stageTitle})",
			headlineNamed: 'Colonna "{column}" inesistente ({stageTitle})',
			tip: "Verifica il nome esatto della colonna o il prefisso tabella (es. v.importo, a.nome) nello schema attivo.",
		},
		undefinedColumnWhere: {
			headline: "Colonna inesistente ({stageTitle})",
			headlineNamed: 'Colonna "{column}" inesistente ({stageTitle})',
			tip: "Controlla il nome della colonna usata nella clausola WHERE (oppure ricorda che gli alias definiti nella SELECT non esistono ancora allo Step 3).",
		},
		undefinedColumnHaving: {
			headline: "Colonna inesistente ({stageTitle})",
			headlineNamed: 'Colonna "{column}" inesistente ({stageTitle})',
			tip: "In HAVING usa direttamente l'espressione aggregata (es. COUNT(*) o SUM(importo)), perché gli alias della SELECT nascono solo allo Step 7.",
		},
		undefinedTable: {
			headline: "Tabella non trovata ({stageTitle})",
			headlineNamed: 'Tabella "{table}" inesistente ({stageTitle})',
			tip: "Verifica il nome della tabella in FROM o JOIN (puoi controllare le tabelle presenti nel tab Schema & Vincoli).",
		},
		syntax42601: {
			headline: "Errore di sintassi SQL: la query non può essere avviata",
			tip: "PostgreSQL si ferma prima della pipeline se trova virgole mancanti, apici non chiusi o clausole fuori ordine (es. WHERE deve stare prima di GROUP BY, HAVING prima di ORDER BY).",
		},
		typeMismatchAggregate: {
			headline: "Tipo o funzione non compatibile ({stageTitle})",
			tip: "Le funzioni SUM e AVG richiedono una colonna numerica (come importo), non una colonna di testo.",
		},
		typeMismatchValue: {
			headline: "Tipo o funzione non compatibile ({stageTitle})",
			tip: "Controlla che i valori confrontati nella condizione abbiano lo stesso tipo della colonna (testo tra apici singoli, numeri senza apici).",
		},
		genericExecution: {
			headline: "Esecuzione interrotta da PostgreSQL",
			tip: "Correggi l'errore segnalato qui sotto ed esegui di nuovo la query.",
		},
		genericParse: {
			headline: "Errore di parsing SQL.",
			tip: "Correggi l'errore segnalato qui sotto ed esegui di nuovo la query.",
		},
	},
} as const;

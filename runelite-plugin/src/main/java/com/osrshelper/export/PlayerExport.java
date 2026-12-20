package com.osrshelper.export;

import java.util.List;
import lombok.Value;

/**
 * The JSON the plugin copies. osrs-helper's importer reads this shape
 * (client/src/lib/runeliteImport.ts): bump {@link #VERSION} on any breaking change.
 */
@Value
class PlayerExport
{
	static final String FORMAT = "osrs-helper/runelite-export";
	static final int VERSION = 1;

	String format = FORMAT;
	int version = VERSION;
	String username;
	/** ISO-8601 instant. */
	String exportedAt;
	List<QuestEntry> quests;
	List<DiaryEntry> diaries;

	@Value
	static class QuestEntry
	{
		String name;
		/** NOT_STARTED, IN_PROGRESS or FINISHED. */
		String state;
	}

	@Value
	static class DiaryEntry
	{
		String area;
		String tier;
		boolean complete;
	}
}

package com.osrshelper.export;

import net.runelite.client.RuneLite;
import net.runelite.client.externalplugins.ExternalPluginManager;

/** Runs RuneLite with this plugin loaded: `./gradlew run`. */
public class OsrsHelperExportPluginTest
{
	public static void main(String[] args) throws Exception
	{
		ExternalPluginManager.loadBuiltin(OsrsHelperExportPlugin.class);
		RuneLite.main(args);
	}
}

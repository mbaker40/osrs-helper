package com.osrshelper.export;

import com.google.gson.Gson;
import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Consumer;
import javax.inject.Inject;
import javax.swing.SwingUtilities;
import lombok.extern.slf4j.Slf4j;
import net.runelite.api.Client;
import net.runelite.api.GameState;
import net.runelite.api.Player;
import net.runelite.api.Quest;
import net.runelite.client.callback.ClientThread;
import net.runelite.client.plugins.Plugin;
import net.runelite.client.plugins.PluginDescriptor;
import net.runelite.client.ui.ClientToolbar;
import net.runelite.client.ui.NavigationButton;

@Slf4j
@PluginDescriptor(
	name = "osrs-helper export",
	description = "Copies your quest and achievement diary completion as JSON, to import into osrs-helper",
	tags = {"quests", "diaries", "export", "planner"}
)
public class OsrsHelperExportPlugin extends Plugin
{
	@Inject
	private Client client;

	@Inject
	private ClientThread clientThread;

	@Inject
	private ClientToolbar clientToolbar;

	@Inject
	private Gson gson;

	private NavigationButton navButton;

	@Override
	protected void startUp()
	{
		ExportPanel panel = new ExportPanel(this);
		navButton = NavigationButton.builder()
			.tooltip("osrs-helper export")
			.icon(icon())
			.priority(10)
			.panel(panel)
			.build();
		clientToolbar.addNavigation(navButton);
	}

	@Override
	protected void shutDown()
	{
		clientToolbar.removeNavigation(navButton);
		navButton = null;
	}

	/**
	 * Reads quest and diary state on the client thread, then hands the JSON (or null when not
	 * logged in) to {@code done} on the Swing thread.
	 */
	void export(Consumer<String> done)
	{
		clientThread.invoke(() ->
		{
			String json = null;
			if (client.getGameState() == GameState.LOGGED_IN)
			{
				json = gson.toJson(read());
			}
			String result = json;
			SwingUtilities.invokeLater(() -> done.accept(result));
		});
	}

	private PlayerExport read()
	{
		List<PlayerExport.QuestEntry> quests = new ArrayList<>();
		for (Quest quest : Quest.values())
		{
			quests.add(new PlayerExport.QuestEntry(quest.getName(), quest.getState(client).name()));
		}

		List<PlayerExport.DiaryEntry> diaries = new ArrayList<>();
		for (Diary diary : Diary.values())
		{
			diaries.add(new PlayerExport.DiaryEntry(
				diary.getArea(), diary.getTier(), client.getVarbitValue(diary.getVarbit()) > 0));
		}

		Player player = client.getLocalPlayer();
		String username = player == null ? null : player.getName();
		return new PlayerExport(username, Instant.now().toString(), quests, diaries);
	}

	/** A quest-log style tick, drawn so the plugin ships without image resources. */
	private static BufferedImage icon()
	{
		BufferedImage img = new BufferedImage(16, 16, BufferedImage.TYPE_INT_ARGB);
		Graphics2D g = img.createGraphics();
		g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
		g.setColor(new Color(0xC8, 0xA4, 0x5C));
		g.fillRoundRect(1, 1, 14, 14, 3, 3);
		g.setColor(new Color(0x2B, 0x22, 0x14));
		g.setStroke(new BasicStroke(2f));
		g.drawPolyline(new int[]{4, 7, 12}, new int[]{8, 11, 5}, 3);
		g.dispose();
		return img;
	}
}

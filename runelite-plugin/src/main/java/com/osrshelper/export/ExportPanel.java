package com.osrshelper.export;

import java.awt.BorderLayout;
import java.awt.Toolkit;
import java.awt.datatransfer.StringSelection;
import javax.swing.BorderFactory;
import javax.swing.Box;
import javax.swing.BoxLayout;
import javax.swing.JButton;
import javax.swing.JLabel;
import javax.swing.JPanel;
import net.runelite.client.ui.ColorScheme;
import net.runelite.client.ui.PluginPanel;

class ExportPanel extends PluginPanel
{
	private final JLabel status = new JLabel();

	ExportPanel(OsrsHelperExportPlugin plugin)
	{
		setLayout(new BorderLayout());
		setBorder(BorderFactory.createEmptyBorder(10, 10, 10, 10));

		JPanel body = new JPanel();
		body.setLayout(new BoxLayout(body, BoxLayout.Y_AXIS));
		body.setBackground(ColorScheme.DARK_GRAY_COLOR);

		JLabel intro = new JLabel("<html>Copies your quest and achievement diary completion. "
			+ "Paste it into osrs-helper on the Quests page with <b>Import from RuneLite</b>.</html>");
		intro.setAlignmentX(LEFT_ALIGNMENT);

		JButton copy = new JButton("Copy export");
		copy.setAlignmentX(LEFT_ALIGNMENT);
		copy.addActionListener(e ->
		{
			copy.setEnabled(false);
			plugin.export(json ->
			{
				copy.setEnabled(true);
				if (json == null)
				{
					setStatus("Log in to a world first.");
					return;
				}
				Toolkit.getDefaultToolkit().getSystemClipboard().setContents(new StringSelection(json), null);
				setStatus("Copied. Paste it into osrs-helper.");
			});
		});

		status.setAlignmentX(LEFT_ALIGNMENT);

		body.add(intro);
		body.add(Box.createVerticalStrut(10));
		body.add(copy);
		body.add(Box.createVerticalStrut(10));
		body.add(status);
		add(body, BorderLayout.NORTH);
	}

	private void setStatus(String text)
	{
		status.setText("<html>" + text + "</html>");
	}
}

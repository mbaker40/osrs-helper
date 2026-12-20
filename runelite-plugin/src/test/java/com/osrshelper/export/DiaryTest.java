package com.osrshelper.export;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import org.junit.Test;

public class DiaryTest
{
	@Test
	public void coversTwelveAreasWithFourTiersEach()
	{
		assertEquals(48, Diary.values().length);
		Set<String> keys = new HashSet<>();
		Set<Integer> varbits = new HashSet<>();
		for (Diary d : Diary.values())
		{
			assertTrue(Arrays.asList("Easy", "Medium", "Hard", "Elite").contains(d.getTier()));
			assertTrue("duplicate " + d, keys.add(d.getArea() + "/" + d.getTier()));
			assertTrue("shared varbit " + d, varbits.add(d.getVarbit()));
		}
		assertEquals(12, Arrays.stream(Diary.values()).map(Diary::getArea).distinct().count());
	}
}

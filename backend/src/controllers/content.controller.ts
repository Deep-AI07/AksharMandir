import { Request, Response } from 'express';
import prisma from '../config/prisma.js';

// GET /api/content/public - Public: Get all active website sections & public settings
export const getPublicContent = async (_req: Request, res: Response): Promise<void> => {
  try {
    const [sections, settings] = await Promise.all([
      prisma.websiteContent.findMany({
        where: { isActive: true },
        orderBy: { displayOrder: 'asc' },
      }),
      prisma.storeSetting.findMany({
        where: { isPublic: true },
      }),
    ]);

    const formattedSections = sections.reduce((acc: Record<string, any>, sec) => {
      let parsedContent: any = null;
      if (sec.contentJson) {
        try {
          parsedContent = JSON.parse(sec.contentJson);
        } catch {
          parsedContent = sec.contentJson;
        }
      }
      acc[sec.sectionKey] = {
        title: sec.title,
        subtitle: sec.subtitle,
        content: parsedContent,
        imageUrl: sec.imageUrl,
        linkUrl: sec.linkUrl,
      };
      return acc;
    }, {});

    // Simple key->value map for flat copy fields (hero_title, announcement_bar, etc.)
    const contentMap = sections.reduce((acc: Record<string, string>, sec) => {
      if (sec.title !== null && sec.title !== undefined) {
        acc[sec.sectionKey] = sec.title;
      } else if (sec.contentJson) {
        try {
          const parsed = JSON.parse(sec.contentJson);
          acc[sec.sectionKey] = typeof parsed === 'string' ? parsed : sec.contentJson;
        } catch {
          acc[sec.sectionKey] = sec.contentJson;
        }
      }
      return acc;
    }, {});

    const formattedSettings = settings.reduce((acc: Record<string, any>, s) => {
      try {
        acc[s.key] = JSON.parse(s.value);
      } catch {
        acc[s.key] = s.value;
      }
      return acc;
    }, {});

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      success: true,
      data: {
        sections: formattedSections,
        content: contentMap,
        settings: formattedSettings,
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error fetching website content.' });
  }
};

// GET /api/content/admin - Admin: List all content sections
export const getAdminContent = async (_req: Request, res: Response): Promise<void> => {
  try {
    const sections = await prisma.websiteContent.findMany({
      orderBy: { displayOrder: 'asc' },
    });

    res.json({
      success: true,
      data: { sections },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error fetching admin content.' });
  }
};

// POST /api/content/admin/upsert - Admin: Upsert content section
export const upsertContent = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      sectionKey,
      key,
      title,
      subtitle,
      content,
      value,
      description,
      imageUrl,
      linkUrl,
      isActive = true,
      displayOrder = 0,
    } = req.body;

    const resolvedKey = (sectionKey || key || '').trim();
    if (!resolvedKey) {
      res.status(400).json({ success: false, message: 'sectionKey is required.' });
      return;
    }

    const resolvedTitle = title !== undefined ? title : value !== undefined ? String(value) : undefined;
    const resolvedSubtitle = subtitle !== undefined ? subtitle : description !== undefined ? String(description) : undefined;
    const contentJson = content !== undefined ? JSON.stringify(content) : value !== undefined ? JSON.stringify(value) : null;

    const upserted = await prisma.websiteContent.upsert({
      where: { sectionKey: resolvedKey },
      update: {
        title: resolvedTitle !== undefined ? resolvedTitle : undefined,
        subtitle: resolvedSubtitle !== undefined ? resolvedSubtitle : undefined,
        contentJson: contentJson !== null ? contentJson : undefined,
        imageUrl: imageUrl !== undefined ? imageUrl : undefined,
        linkUrl: linkUrl !== undefined ? linkUrl : undefined,
        isActive: isActive !== undefined ? Boolean(isActive) : undefined,
        displayOrder: displayOrder !== undefined ? parseInt(displayOrder, 10) : undefined,
      },
      create: {
        sectionKey: resolvedKey,
        title: resolvedTitle ?? null,
        subtitle: resolvedSubtitle ?? null,
        contentJson,
        imageUrl: imageUrl ?? null,
        linkUrl: linkUrl ?? null,
        isActive: Boolean(isActive),
        displayOrder: parseInt(displayOrder, 10) || 0,
      },
    });

    res.json({
      success: true,
      message: 'Website content updated.',
      data: { section: upserted },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error updating website content.' });
  }
};

// GET /api/content/settings - Admin: Get all settings
export const getAdminSettings = async (_req: Request, res: Response): Promise<void> => {
  try {
    const settings = await prisma.storeSetting.findMany();
    const formatted = settings.reduce((acc: Record<string, any>, s) => {
      try {
        acc[s.key] = JSON.parse(s.value);
      } catch {
        acc[s.key] = s.value;
      }
      return acc;
    }, {});

    res.json({
      success: true,
      data: { settings: formatted },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error fetching store settings.' });
  }
};

// POST /api/content/settings - Admin: Update store settings
export const updateAdminSetting = async (req: Request, res: Response): Promise<void> => {
  try {
    const { key, value, description, isPublic } = req.body;

    if (!key || value === undefined) {
      res.status(400).json({ success: false, message: 'Key and value are required.' });
      return;
    }

    const valueStr = typeof value === 'object' ? JSON.stringify(value) : String(value);

    const setting = await prisma.storeSetting.upsert({
      where: { key },
      update: {
        value: valueStr,
        description: description !== undefined ? description : undefined,
        isPublic: isPublic !== undefined ? Boolean(isPublic) : undefined,
      },
      create: {
        key,
        value: valueStr,
        description: description ?? null,
        isPublic: isPublic !== undefined ? Boolean(isPublic) : false,
      },
    });

    res.json({
      success: true,
      message: `Setting ${key} updated successfully.`,
      data: { setting },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || 'Error updating settings.' });
  }
};

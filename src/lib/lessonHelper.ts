import type { ActionSceneType, IEPWord, LessonDraft, SupportedLanguage } from '../db/schema';
import { makeId } from '../db/repos/profiles';

interface GoalTemplate {
  keywords: string[];
  title: string;
  scenario: string;
  actionType: ActionSceneType;
  suggestedWords: string[];
  teacherScript: string;
  carryOverTip: string;
  visualCue: string;
  durationMinutes: number;
}

const GOAL_TEMPLATES: GoalTemplate[] = [
  {
    keywords: ['water', 'drink', 'thirst', 'neeru', 'paani', 'lunch', 'bottle'],
    title: 'Ask for Water',
    scenario: 'Show an empty glass during break or lunch time and invite the student to ask for water.',
    actionType: 'water',
    suggestedWords: ['Water', 'More', 'Help'],
    teacherScript:
      'Point to the glass and say the home-language word once calmly. Wait 5 seconds for the child’s version. Celebrate immediately when the glass fills.',
    carryOverTip:
      'Pause briefly before handing the bottle at snack time and wait for the child to say their word or tap the picture.',
    visualCue: 'Use a real photo of the child’s own water bottle or steel tumbler.',
    durationMinutes: 6,
  },
  {
    keywords: ['food', 'eat', 'canteen', 'order', 'snack', 'meal', 'oota', 'khana', 'tiffin'],
    title: 'Order Food at Break',
    scenario: 'Practice asking for a meal or snack when the tiffin or canteen plate appears.',
    actionType: 'food',
    suggestedWords: ['Food', 'Water', 'More'],
    teacherScript:
      'Let the child choose between two foods or confirm their order. Play the familiar teacher voice prompt first, then let them try twice before moving on.',
    carryOverTip:
      'At lunch, invite the child to request one item using the same word with the helper or parent.',
    visualCue: 'Show a clear photo of the actual school plate or favourite lunchbox.',
    durationMinutes: 7,
  },
  {
    keywords: ['bus', 'travel', 'home', 'board', 'transport', 'van', 'school'],
    title: 'Board the School Bus',
    scenario: 'Practice calling out when the bus arrives and asking to stop or wait safely.',
    actionType: 'bus',
    suggestedWords: ['Bus', 'Stop', 'Help'],
    teacherScript:
      'Show the bus card when lining up for dispersal. Prompt softly if needed, then reinforce immediately when the bus rolls up on screen.',
    carryOverTip:
      'Have the child point to and say “bus” when they see the school vehicle in the gate area.',
    visualCue: 'Take a real photo of the student’s actual school bus or van number.',
    durationMinutes: 6,
  },
  {
    keywords: ['help', 'stuck', 'teacher', 'support', 'madad', 'sahaya', 'ask'],
    title: 'Ask for Help',
    scenario: 'Practice calling for teacher help instead of staying silent or frustrated during a task.',
    actionType: 'help',
    suggestedWords: ['Help', 'Teacher', 'Stop'],
    teacherScript:
      'Pause a simple activity (like opening a box) and model “help” gently. As soon as the child speaks or taps, respond right away.',
    carryOverTip:
      'Create two tiny “friendly wait” moments each day (jar lid, bag zip) to encourage asking for help.',
    visualCue: 'Pair the word with a photo of the student’s classroom teacher waving.',
    durationMinutes: 5,
  },
  {
    keywords: ['toilet', 'washroom', 'bathroom', 'restroom', 'pee'],
    title: 'Ask for the Washroom',
    scenario: 'Practice requesting the washroom calmly before breaks and transitions.',
    actionType: 'toilet',
    suggestedWords: ['Toilet', 'Help', 'Water'],
    teacherScript:
      'Use a calm, matter-of-fact voice. Keep the door picture clear and high contrast. Always allow touch as an equal option.',
    carryOverTip:
      'Place the same printed photo beside the classroom door so the child can connect the screen card to the real place.',
    visualCue: 'Photograph the school’s actual washroom door sign.',
    durationMinutes: 5,
  },
  {
    keywords: ['stop', 'break', 'rest', 'pause', 'no', 'wait', 'calm', 'tired'],
    title: 'Ask for a Break',
    scenario: 'Teach the child a respectful way to say “stop” or “no” when they need a calm pause.',
    actionType: 'stop',
    suggestedWords: ['Stop', 'No', 'Help'],
    teacherScript:
      'Honour “stop” immediately every single time during practice so the child learns their voice has real power.',
    carryOverTip:
      'Use the same calm “stop” gesture when transitioning away from loud activities.',
    visualCue: 'Keep screens in low-stimulation Focus Mode with captions enabled.',
    durationMinutes: 5,
  },
];

/**
 * Offline template-based teacher Lesson Helper.
 * Keeps unpredictable AI output completely away from children:
 * the teacher edits and explicitly approves every draft before a child sees it.
 */
export function draftLessonFromGoal(
  childId: string,
  goalText: string,
  existingWords: IEPWord[],
  _lang: SupportedLanguage,
): LessonDraft {
  const cleanGoal = goalText.trim() || 'Ask for basic classroom needs';
  const lower = cleanGoal.toLowerCase();

  let matchedTemplate: GoalTemplate | undefined;
  let bestHits = 0;

  for (const tpl of GOAL_TEMPLATES) {
    const hits = tpl.keywords.filter((kw) => lower.includes(kw)).length;
    if (hits > bestHits) {
      bestHits = hits;
      matchedTemplate = tpl;
    }
  }

  const chosen: GoalTemplate = matchedTemplate ?? {
    title: cleanGoal.slice(0, 40),
    keywords: [],
    scenario: `Short guided Talk and Do session for: "${cleanGoal}". Pair each word with a real classroom photo.`,
    actionType: 'custom',
    suggestedWords: existingWords.slice(0, 3).map((w) => w.word),
    teacherScript:
      'Keep the session to 5–8 minutes. Play the familiar teacher voice prompt first, wait calmly for the child’s version, and tap Understood or Try again. Move on kindly after two tries.',
    carryOverTip:
      'Note one moment later in the day when the child tries any of these words outside the app.',
    visualCue: 'Use real photos of familiar classroom objects with captions turned on.',
    durationMinutes: 6,
  };

  // Link to actual existing IEP word IDs wherever names match
  const wordIds: string[] = [];
  for (const targetName of chosen.suggestedWords) {
    const match = existingWords.find(
      (w) =>
        w.word.toLowerCase() === targetName.toLowerCase() ||
        w.homeWord.toLowerCase() === targetName.toLowerCase(),
    );
    if (match && !wordIds.includes(match.id)) {
      wordIds.push(match.id);
    }
  }

  if (wordIds.length === 0 && existingWords.length > 0) {
    wordIds.push(...existingWords.slice(0, 3).map((w) => w.id));
  }

  return {
    id: makeId('lesson'),
    childId,
    goalText: cleanGoal,
    title: chosen.title,
    scenario: chosen.scenario,
    actionType: chosen.actionType,
    targetWords: chosen.suggestedWords.length
      ? chosen.suggestedWords
      : existingWords.slice(0, 3).map((w) => w.word),
    wordIds,
    teacherScript: chosen.teacherScript,
    carryOverTip: chosen.carryOverTip,
    visualCue: chosen.visualCue,
    durationMinutes: chosen.durationMinutes,
    approved: false,
    createdAt: Date.now(),
  };
}

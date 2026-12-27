import { Moving, generatedRooms } from "../../src/games/move/model";
import type { BrowserScenario } from "./harness";

export const move: BrowserScenario = async (suite) => {
  const { open, activate, completed } = suite;
  const page = await open("move");
  const rooms = generatedRooms(() => 0);
  for (const [round, room] of rooms.entries()) {
    suite.step(`move: room ${round + 1}/${rooms.length}`);
    const model = new Moving(room, () => 0),
      solution = model.solve()!;
    for (const [i, placement] of solution.entries()) {
      await activate(page, `[data-piece="${i}"]`);
      if (model.rotations[i] !== placement.rotated) {
        await activate(page, ".rotation-zone");
        await activate(page, `[data-piece="${i}"]`);
      }
      await activate(
        page,
        `[data-cell="${placement.y * room.width + placement.x}"]`,
      );
    }
    await page.clock.runFor(1000);
  }
  await completed(page, "move");
};

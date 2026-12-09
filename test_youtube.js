"use strict";

async function runTests() {
  let assertions = 0;
  const check = (condition, message) => {
    assertions++;
    if (!condition) throw new Error(message);
  };
  const tick = async () => { for (let i = 0; i < 16; i++) await Promise.resolve(); };
  const make = (overrides = {}) => ({ side: "*", player: 17, skill: "A", grade: "#", set: 1, videoIndex: 0, videoSeconds: 20, ...overrides });
  const actions = [make(), make({ grade: "=" }), make({ grade: "/", set: 2 }),
    make({ side: "a" }), make({ player: 4 }), make({ player: null }),
    make({ skill: "S" }), make({ skill: "R", grade: "+" }), make({ skill: "R", grade: "#" })];
  for (const [key, count] of Object.entries({
    points: 2, serve: 1, aces: 1, serveErrors: 0, receptions: 2, receptionErrors: 0,
    positiveReception: 2, perfectReception: 1, attacks: 3, kills: 1, attackErrors: 1,
    blocked: 1, killPercent: 1, attackEfficiency: 3, blockPoints: 0,
  })) check(statisticActions(actions, "*", 17, "all", STAT_ACTIONS[key]).length === count, key);
  check(statisticActions(actions, "*", 17, "2", [["A"]]).length === 1, "Set filter");
  check(statisticActions(actions, "*", null, "all", [["A"]]).length === 1, "Unassigned filter");
  check(statisticActions(actions, "*", undefined, "all", [["A"]]).length === 5, "Team total");
  const defence = [
    ...["=", "/", "-", "!", "+", "#"].map(grade => make({ skill: "D", grade })),
    make({ skill: "D", grade: "#", set: 2 }),
    make({ skill: "D", grade: "+", player: 4 }),
    make({ skill: "D", grade: "=", player: null }),
    make({ skill: "D", grade: "!", side: "a" }),
    make(),
  ];
  const defenceRow = (number, selected) => ({
    number, name: number === null ? "Unassigned" : `Player ${number}`, libero: false,
    ...Object.fromEntries(STAT_COLUMNS.filter(([key]) => !key.includes(".")).map(([key, , , percent]) => [key, percent ? null : 0])),
    skills: Object.fromEntries(Object.keys(SKILL_NAMES).map(skill => [skill, {
      total: selected.filter(action => action.skill === skill).length,
      grades: Object.fromEntries(["=", "/", "-", "!", "+", "#"].map(grade => [
        grade, selected.filter(action => action.skill === skill && action.grade === grade).length,
      ])),
    }])),
  });
  const summary = selected => ({
    actionCount: selected.length,
    teams: ["*", "a"].map(side => {
      const teamActions = selected.filter(action => action.side === side);
      return {
        side, name: side === "*" ? "Home" : "Away", totals: defenceRow(undefined, teamActions),
        players: [17, 4, 9, null].map(number => defenceRow(number, teamActions.filter(action => action.player === number))),
      };
    }),
  });
  let selection = null;
  const panelData = {
    match: { videos: [{ id: "7yl0EOYuQ64", offsetSeconds: 0 }] },
    all: summary(defence), sets: [1, 2].map(number => ({ number, ...summary(defence.filter(action => action.set === number)) })),
    actions: defence, scores: [], warnings: [], auxiliaryRecords: 0,
  };
  const panel = statisticsPanel(panelData, {
    reset() { selection = null; },
    showActions(selected) { selection = selected; },
  });
  const tables = () => panel.querySelectorAll(".stats-output > .stats-table-wrap table");
  const digCell = (table, row, key) => {
    const index = STAT_COLUMNS.findIndex(column => column[0] === key) + 2;
    return table.querySelector(row).children[index];
  };
  const totalKey = "skills.D.total";
  check(digCell(tables()[0], "tbody tr", totalKey).textContent === "7", "Player defence attempts use existing nested JSON");
  digCell(tables()[0], "tbody tr", totalKey).querySelector("button").click();
  check(selection.length === 7 && selection.every(action => action.skill === "D" && action.player === 17 && action.side === "*"), "Total defence clips include every evaluation");
  check(digCell(tables()[0], "tfoot tr", totalKey).textContent === "9", "Team defence total includes other and unassigned players");
  for (const grade of ["=", "/", "-", "!", "+", "#"]) {
    const key = `skills.D.grades.${grade}`;
    const count = grade === "#" ? 2 : 1;
    const button = digCell(tables()[0], "tbody tr", key).querySelector("button");
    check(button.textContent === String(count), `Rendered defence grade ${grade}`);
    button.click();
    check(selection.length === count && selection.every(action => action.skill === "D" && action.grade === grade && action.player === 17 && action.side === "*"), `Defence clips ${grade}`);
  }
  check(digCell(tables()[0], "tbody tr:nth-child(3)", totalKey).textContent === "0"
    && !digCell(tables()[0], "tbody tr:nth-child(3)", totalKey).querySelector("button"), "No attempts renders a non-clickable zero");
  digCell(tables()[0], "tbody tr:last-child", totalKey).querySelector("button").click();
  check(selection.length === 1 && selection[0].player === null, "Unassigned defence clips");
  const setSelect = panel.querySelector("#stats-set");
  setSelect.value = "2";
  setSelect.dispatchEvent(new Event("change"));
  check(selection === null, "Changing set resets playback");
  digCell(tables()[0], "tbody tr", totalKey).querySelector("button").click();
  check(selection.length === 1 && selection[0].set === 2, "Defence clips follow set filter");
  setSelect.value = "all";
  setSelect.dispatchEvent(new Event("change"));
  const teamSelect = panel.querySelector("#stats-team");
  teamSelect.value = "a";
  teamSelect.dispatchEvent(new Event("change"));
  check(tables().length === 1 && tables()[0].caption.textContent.startsWith("Away"), "Defence follows team filter");
  digCell(tables()[0], "tfoot tr", totalKey).querySelector("button").click();
  check(selection.length === 1 && selection[0].side === "a", "Team defence clips respect side");
  const noVideo = statisticsPanel({ ...panelData, match: { videos: [] } }, { reset() {} });
  check(!noVideo.querySelector(".stats-output > .stats-table-wrap .stat-link")
    && digCell(noVideo.querySelector(".stats-output > .stats-table-wrap table"), "tbody tr", totalKey).textContent === "7", "Defence remains visible without video");
  const videos = [{ id: "7yl0EOYuQ64", offsetSeconds: 5 }, { id: "abcdefghijk", offsetSeconds: -10 }];
  const clip = timedClip(make(), videos);
  check(clip.start === 23 && clip.end === 29 && clip.seconds === 25, "Positive offset");
  check(timedClip(make({ videoIndex: 1 }), videos).start === 8, "Negative offset");
  check(timedClip(make({ videoSeconds: 0 }), [{ ...videos[0], offsetSeconds: 0 }]).start === 0, "Zero timestamp");
  for (const action of [make({ videoSeconds: null }), make({ videoSeconds: -1 }), make({ videoSeconds: NaN }),
    make({ videoIndex: 99 }), make({ videoIndex: null }), make({ videoIndex: 1, videoSeconds: 5 })]) {
    check(timedClip(action, videos) === null, "Invalid or missing reference must not be guessed");
  }
  const originalYT = window.YT;
  let fake = null;
  let delayedReady = null;
  let delayReady = false;
  class FakePlayer {
    constructor(element, options) {
      fake = this;
      this.events = options.events;
      this.time = 0;
      this.duration = 100;
      this.state = -1;
      this.id = "";
      this.loads = [];
      this.destroyed = false;
      if (delayReady) delayedReady = () => options.events.onReady({ target: this });
      else queueMicrotask(() => options.events.onReady({ target: this }));
    }
    loadVideoById(parameters) {
      this.loads.push(parameters);
      this.id = parameters.videoId;
      this.time = parameters.startSeconds;
      this.state = 1;
      this.events.onStateChange({ data: 1 });
    }
    cueVideoById(parameters) { this.id = parameters.videoId; this.time = 0; this.state = 5; }
    pauseVideo() { this.state = 2; }
    getCurrentTime() { return this.time; }
    getDuration() { return this.duration; }
    getVideoData() { return { video_id: this.id }; }
    getPlayerState() { return this.state; }
    destroy() { this.destroyed = true; this.state = 2; }
    ended() {
      this.time = this.loads.at(-1).endSeconds;
      this.state = 0;
      this.events.onStateChange({ data: 0 });
    }
  }
  window.YT = { Player: FakePlayer };
  const host = node("div");
  document.body.append(host);
  const playback = youtubePlayback({ videos });
  host.append(playback.element);
  const message = () => host.querySelector(".playback > p").textContent;
  let second = null;
  try {
    playback.showActions([make(), make({ videoSeconds: 40 }), make({ videoIndex: 1, videoSeconds: 60 })], "Attacks");
    await tick();
    check(fake.loads[0].startSeconds === 23 && fake.loads[0].endSeconds === 29, "First clip bounds");
    check(host.querySelectorAll(".clip-list button").length === 3, "Queue count");
    fake.ended();
    await tick();
    check(fake.loads.at(-1).startSeconds === 43 && fake.state === 1, "Automatic next clip");
    fake.ended();
    await tick();
    check(fake.id === "abcdefghijk" && fake.time === 48, "Multi-video reference");
    fake.ended();
    await tick();
    check(fake.state === 2 && message().includes("Playlist finished: 3"), "Last clip stops");
    const buttons = host.querySelectorAll(".clip-controls button");
    buttons[1].click();
    await tick();
    check(fake.state === 1 && fake.time === 48, "Replay");
    buttons[0].click();
    await tick();
    check(fake.id === "7yl0EOYuQ64" && fake.time === 43, "Previous");
    playback.reset();
    check(fake.state === 2 && host.querySelector(".action-playlist").hidden, "Reset stops playback");
    playback.showActions([make({ videoSeconds: 110 })], "Out of range");
    await tick();
    check(message().includes("outside the YouTube recording"), "Duration validation");
    playback.showActions([make({ videoSeconds: null })], "Missing");
    check(message().includes("No playable clips"), "Missing time error");
    playback.showActions([make()], "Autoplay");
    await tick();
    fake.events.onAutoplayBlocked();
    check(message().includes("blocked autoplay"), "Autoplay explanation");
    fake.events.onError({ data: 150 });
    check(fake.state === 2 && message().includes("does not allow embedded playback"), "Embedding error");
    playback.showActions([make()], "Rapid old selection");
    playback.showActions([make({ videoSeconds: 70 })], "Rapid new selection");
    await tick();
    check(fake.loads.at(-1).startSeconds === 73, "Late async selection cannot replace new clip");
    playback.dispose();
    check(fake.destroyed, "Destroy player");
    delayReady = true;
    second = youtubePlayback({ videos });
    host.append(second.element);
    second.showActions([make()], "First while initializing");
    await tick();
    const pending = fake;
    second.showActions([make({ videoSeconds: 80 })], "Second while initializing");
    await tick();
    check(pending.loads.length === 0, "Wait for ready before playing");
    delayedReady();
    await tick();
    check(pending.loads.length === 1 && pending.loads[0].startSeconds === 83, "Only latest selection after ready");
    second.dispose();
    check(pending.destroyed, "Pending player is cleaned up");
  } finally {
    playback.dispose();
    second?.dispose();
    host.remove();
    window.YT = originalYT;
  }
  return { assertions, result: "passed" };
}

runTests().then(result => {
  document.getElementById("result").textContent = JSON.stringify(result);
  document.body.dataset.result = "passed";
}).catch(error => {
  document.getElementById("result").textContent = error.stack;
  document.body.dataset.result = "failed";
});

const {
  EmbedBuilder,
  PermissionFlagsBits
} = require("discord.js");

const fs = require("fs");
const path = require("path");

const {
  addHistory
} = require("./moderation");

const PREFIX = process.env.PREFIX || ".";

const dataPath = path.join(
  __dirname,
  "..",
  "data"
);

const warnsPath = path.join(
  dataPath,
  "warns.json"
);

if (!fs.existsSync(dataPath)) {
  fs.mkdirSync(dataPath, {
    recursive: true
  });
}

function loadJSON(file, fallback) {
  try {
    if (!fs.existsSync(file)) {
      fs.writeFileSync(
        file,
        JSON.stringify(
          fallback,
          null,
          2
        )
      );

      return fallback;
    }

    return JSON.parse(
      fs.readFileSync(
        file,
        "utf8"
      )
    );
  } catch {
    return fallback;
  }
}

function saveJSON(file, data) {
  fs.writeFileSync(
    file,
    JSON.stringify(
      data,
      null,
      2
    )
  );
}

let warns = loadJSON(
  warnsPath,
  {}
);

// ─────────────────────────────────────
// HELPERS
// ─────────────────────────────────────

function actionEmbed(description) {
  return new EmbedBuilder()
    .setDescription(description);
}

function moderatorCan(
  message,
  permission
) {
  return message.member.permissions.has(
    permission
  );
}

function botCan(
  message,
  permission
) {
  return message.guild.members.me.permissions.has(
    permission
  );
}

function getReason(args) {
  return (
    args.join(" ").trim() ||
    "No reason provided"
  );
}

async function safeDM(
  user,
  embed
) {
  try {
    await user.send({
      embeds: [embed]
    });

    return true;
  } catch {
    return false;
  }
}

async function findMember(
  message,
  input
) {
  if (!input) {
    return null;
  }

  const mentioned =
    message.mentions.members.first();

  if (mentioned) {
    return mentioned;
  }

  if (/^\d{17,20}$/.test(input)) {
    try {
      return await message.guild.members.fetch(
        input
      );
    } catch {
      return null;
    }
  }

  const search =
    input.toLowerCase();

  return message.guild.members.cache.find(
    member =>
      member.user.username.toLowerCase() === search ||
      member.displayName.toLowerCase() === search ||
      member.user.tag.toLowerCase() === search
  ) || null;
}

function canModerate(
  message,
  member
) {
  if (
    member.id ===
    message.author.id
  ) {
    return false;
  }

  if (member.user.bot) {
    return false;
  }

  if (
    member.roles.highest.position >=
    message.member.roles.highest.position
  ) {
    return false;
  }

  if (
    member.roles.highest.position >=
    message.guild.members.me.roles.highest.position
  ) {
    return false;
  }

  return true;
}

function getWarningNumber(
  input
) {
  if (!input) {
    return null;
  }

  const number =
    Number(input);

  if (
    !Number.isInteger(number) ||
    number < 1
  ) {
    return null;
  }

  return number;
}

// ─────────────────────────────────────
// WARN
// ─────────────────────────────────────

async function warn(
  message,
  args
) {
  if (
    !moderatorCan(
      message,
      PermissionFlagsBits.ModerateMembers
    )
  ) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to warn members."
        )
      ]
    });

    return true;
  }

  const target =
    args.shift();

  if (!target) {
    await message.reply({
      embeds: [
        actionEmbed(
          `Usage: \`${PREFIX}warn @user <reason>\``
        )
      ]
    });

    return true;
  }

  const member =
    await findMember(
      message,
      target
    );

  if (!member) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> I couldn't find that member."
        )
      ]
    });

    return true;
  }

  if (!canModerate(message, member)) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> you cannot warn this member."
        )
      ]
    });

    return true;
  }

  const reason =
    getReason(args);

  if (!warns[member.id]) {
    warns[member.id] = [];
  }

  const warning = {
    id: Date.now().toString(),
    reason,
    moderatorId: message.author.id,
    moderatorTag: message.author.tag,
    createdAt: Date.now()
  };

  warns[member.id].push(
    warning
  );

  saveJSON(
    warnsPath,
    warns
  );

  const total =
    warns[member.id].length;

  await safeDM(
    member.user,
    actionEmbed(
      `<a:1h_v_exclamationmark:1536099391503335424> you have been **warned**.\n\n` +
      `<:1h_z_0:1536099399652999279> reason : ${reason}\n\n` +
      `<:1h_z_1:1536099402895073443> moderator : ${message.author}\n` +
      `<:1h_z_0:1536099399652999279> warnings : **${total}**`
    )
  );

  addHistory(
    message.guild,
    member.id,
    "Warn",
    reason,
    message.author
  );

  await message.reply({
    embeds: [
      actionEmbed(
        `<a:1h_v_exclamationmark:1536099391503335424> successfully warned ${member}.\n\n` +
        `<:1h_z_0:1536099399652999279> reason : ${reason}\n` +
        `<:1h_z_1:1536099402895073443> warnings : **${total}**`
      )
    ]
  });

  return true;
}

// ─────────────────────────────────────
// WARNINGS
// ─────────────────────────────────────

async function warnings(
  message,
  args
) {
  if (
    !moderatorCan(
      message,
      PermissionFlagsBits.ModerateMembers
    )
  ) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to view warnings."
        )
      ]
    });

    return true;
  }

  const target =
    args.shift();

  if (!target) {
    await message.reply({
      embeds: [
        actionEmbed(
          `Usage: \`${PREFIX}warnings @user\``
        )
      ]
    });

    return true;
  }

  const member =
    await findMember(
      message,
      target
    );

  if (!member) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> I couldn't find that member."
        )
      ]
    });

    return true;
  }

  const userWarns =
    warns[member.id] || [];

  if (!userWarns.length) {
    await message.reply({
      embeds: [
        actionEmbed(
          `<a:s4_ribbon:1536105740396400641> ${member} has no warnings.`
        )
      ]
    });

    return true;
  }

  const list =
    userWarns
      .map(
        (warning, index) =>
          `**${index + 1}.** ${warning.reason}\n` +
          `-# moderator: <@${warning.moderatorId}>`
      )
      .join("\n\n");

  await message.reply({
    embeds: [
      actionEmbed(
        `<a:1h_v_exclamationmark:1536099391503335424> warnings for ${member}\n\n${list}`
      )
    ]
  });

  return true;
}

// ─────────────────────────────────────
// UNWARN
// ─────────────────────────────────────

async function unwarn(
  message,
  args
) {
  if (
    !moderatorCan(
      message,
      PermissionFlagsBits.ModerateMembers
    )
  ) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to remove warnings."
        )
      ]
    });

    return true;
  }

  const target =
    args.shift();

  const numberInput =
    args.shift();

  if (
    !target ||
    !numberInput
  ) {
    await message.reply({
      embeds: [
        actionEmbed(
          `Usage: \`${PREFIX}unwarn @user <number>\``
        )
      ]
    });

    return true;
  }

  const member =
    await findMember(
      message,
      target
    );

  if (!member) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> I couldn't find that member."
        )
      ]
    });

    return true;
  }

  const number =
    getWarningNumber(
      numberInput
    );

  if (!number) {
    await message.reply({
      embeds: [
        actionEmbed(
          `Usage: \`${PREFIX}unwarn @user <number>\``
        )
      ]
    });

    return true;
  }

  const userWarns =
    warns[member.id] || [];

  if (
    number >
    userWarns.length
  ) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> that warning does not exist."
        )
      ]
    });

    return true;
  }

  const removed =
    userWarns.splice(
      number - 1,
      1
    )[0];

  warns[member.id] =
    userWarns;

  saveJSON(
    warnsPath,
    warns
  );

  addHistory(
    message.guild,
    member.id,
    "Unwarn",
    removed.reason,
    message.author
  );

  await safeDM(
    member.user,
    actionEmbed(
      `<a:000:1536075531114643606> warning **#${number}** has been removed.\n\n` +
      `<:1h_z_0:1536099399652999279> reason : ${removed.reason}\n\n` +
      `<:1h_z_1:1536099402895073443> moderator : ${message.author}`
    )
  );

  await message.reply({
    embeds: [
      actionEmbed(
        `<a:000:1536075531114643606> removed warning **#${number}** from ${member}.\n\n` +
        `<:1h_z_0:1536099399652999279> reason : ${removed.reason}`
      )
    ]
  });

  return true;
}

// ─────────────────────────────────────
// CLEAR WARNS
// ─────────────────────────────────────

async function clearwarns(
  message,
  args
) {
  if (
    !moderatorCan(
      message,
      PermissionFlagsBits.ModerateMembers
    )
  ) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to clear warnings."
        )
      ]
    });

    return true;
  }

  const target =
    args.shift();

  if (!target) {
    await message.reply({
      embeds: [
        actionEmbed(
          `Usage: \`${PREFIX}clearwarns @user\``
        )
      ]
    });

    return true;
  }

  const member =
    await findMember(
      message,
      target
    );

  if (!member) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> I couldn't find that member."
        )
      ]
    });

    return true;
  }

  const amount =
    (warns[member.id] || []).length;

  warns[member.id] = [];

  saveJSON(
    warnsPath,
    warns
  );

  addHistory(
    message.guild,
    member.id,
    "Clear warnings",
    `Cleared ${amount} warnings`,
    message.author
  );

  await safeDM(
    member.user,
    actionEmbed(
      `<a:000:1536075531114643606> your warnings have been **cleared**.\n\n` +
      `<:1h_z_0:1536099399652999279> warnings removed : **${amount}**\n` +
      `<:1h_z_1:1536099402895073443> moderator : ${message.author}`
    )
  );

  await message.reply({
    embeds: [
      actionEmbed(
        `<a:000:1536075531114643606> successfully cleared **${amount}** warnings from ${member}.`
      )
    ]
  });

  return true;
}

// ─────────────────────────────────────
// ROUTER
// ─────────────────────────────────────

async function handleWarns(
  message
) {
  if (message.author.bot) {
    return false;
  }

  if (!message.guild) {
    return false;
  }

  if (!message.content.startsWith(PREFIX)) {
    return false;
  }

  const args =
    message.content
      .slice(PREFIX.length)
      .trim()
      .split(/\s+/);

  const command =
    args.shift()?.toLowerCase();

  switch (command) {

    case "warn":
      return warn(
        message,
        args
      );

    case "warnings":
    case "warns":
      return warnings(
        message,
        args
      );

    case "unwarn":
      return unwarn(
        message,
        args
      );

    case "clearwarns":
    case "clearwarnings":
      return clearwarns(
        message,
        args
      );

    default:
      return false;
  }
}

module.exports = {
  handleWarns
};
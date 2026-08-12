const {
  EmbedBuilder,
  PermissionFlagsBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle
} = require("discord.js");

const PREFIX = process.env.PREFIX || ".";
const PER_PAGE = 3;

// ─────────────────────────────────────
// MODERATION HISTORY
// ─────────────────────────────────────

function getHistoryStore(guild) {
  if (!guild.moderationHistory) {
    guild.moderationHistory = new Map();
  }

  return guild.moderationHistory;
}

// ─────────────────────────────────────
// ADD HISTORY ENTRY
// ─────────────────────────────────────

function addHistory(guild, userId, action, reason, moderator) {
  const history = getHistoryStore(guild);

  if (!history.has(userId)) {
    history.set(userId, []);
  }

  history.get(userId).push({
    action,
    reason: reason || "No reason provided",
    moderatorId: moderator.id,
    moderatorTag: moderator.tag,
    timestamp: Date.now()
  });
}

// ─────────────────────────────────────
// FIND MEMBER (id / mention / username / nickname)
// ─────────────────────────────────────

async function findMember(message, input) {
  if (!input) return null;

  const mention = input.match(/^<@!?(\d+)>$/);
  const id = mention ? mention[1] : /^\d{17,20}$/.test(input) ? input : null;

  if (id) {
    try {
      return await message.guild.members.fetch(id);
    } catch {
      return null;
    }
  }

  const search = input.toLowerCase();

  return (
    message.guild.members.cache.find(
      m =>
        m.user.username.toLowerCase() === search ||
        m.displayName.toLowerCase() === search ||
        m.user.tag.toLowerCase() === search
    ) || null
  );
}

// ─────────────────────────────────────
// PAGE BUILDER
// ─────────────────────────────────────

function buildHistoryEmbed(user, entries, page, totalPages) {
  const start = page * PER_PAGE;

  const pageEntries = entries.slice(start, start + PER_PAGE);

  const list = pageEntries
    .map((entry, index) => {

      const date = Math.floor(
        entry.timestamp / 1000
      );

      return (
        `**${start + index + 1}. ${entry.action}**\n` +
        `<:1h_z_0:1536099399652999279> reason : ${entry.reason}\n` +
        `<:1h_z_1:1536099402895073443> moderator : <@${entry.moderatorId}>\n` +
        `-# <t:${date}:R>`
      );
    })
    .join("\n\n");

  return new EmbedBuilder()
    .setDescription(
      `<a:1h_v_exclamationmark:1536099391503335424> moderation history for ${user}\n\n${list}`
    )
    .setFooter({
      text: `Page ${page + 1}/${totalPages}`
    });
}

function buildHistoryRow(page, totalPages) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("history_prev")
      .setLabel("◀")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(page === 0),
    new ButtonBuilder()
      .setCustomId("history_next")
      .setLabel("▶")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(page === totalPages - 1)
  );
}

// ─────────────────────────────────────
// HISTORY
// ─────────────────────────────────────

async function history(message, user) {

  if (
    !message.member.permissions.has(
      PermissionFlagsBits.ModerateMembers
    )
  ) {
    await message.reply({
      embeds: [
        new EmbedBuilder().setDescription(
          "<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to view moderation history."
        )
      ]
    });

    return true;
  }

  if (!user) {
    await message.reply({
      embeds: [
        new EmbedBuilder().setDescription(
          `Usage: \`${PREFIX}history <mention | id | username | nickname>\``
        )
      ]
    });

    return true;
  }

  const historyStore = getHistoryStore(message.guild);

  const entries = (historyStore.get(user.id) || [])
    .slice()
    .reverse();

  if (!entries.length) {
    await message.reply({
      embeds: [
        new EmbedBuilder().setDescription(
          `<a:s4_ribbon:1536105740396400641> no moderation history found for ${user}.`
        )
      ]
    });

    return true;
  }

  const totalPages = Math.ceil(entries.length / PER_PAGE);

  let page = 0;

  const reply = await message.reply({
    embeds: [
      buildHistoryEmbed(user, entries, page, totalPages)
    ],
    components:
      totalPages > 1
        ? [buildHistoryRow(page, totalPages)]
        : []
  });

  if (totalPages <= 1) {
    return true;
  }

  const collector = reply.createMessageComponentCollector({
    filter: interaction =>
      interaction.user.id === message.author.id,
    time: 60_000
  });

  collector.on("collect", async interaction => {

    if (interaction.customId === "history_prev") {
      page = Math.max(0, page - 1);
    } else if (interaction.customId === "history_next") {
      page = Math.min(totalPages - 1, page + 1);
    }

    await interaction.update({
      embeds: [
        buildHistoryEmbed(user, entries, page, totalPages)
      ],
      components: [
        buildHistoryRow(page, totalPages)
      ]
    });
  });

  collector.on("end", () => {
    reply.edit({
      components: []
    }).catch(() => {});
  });

  return true;
}

// ─────────────────────────────────────
// ROUTER
// ─────────────────────────────────────

async function handleModerationHistory(message) {

  if (message.author.bot) {
    return false;
  }

  if (!message.guild) {
    return false;
  }

  if (!message.content.startsWith(PREFIX)) {
    return false;
  }

  const args = message.content
    .slice(PREFIX.length)
    .trim()
    .split(/\s+/);

  const command = args.shift()?.toLowerCase();

  if (
    command !== "history"
  ) {
    return false;
  }

  const target = args.join(" ");

  const user = await findMember(message, target);

  return history(
    message,
    user
  );
}

// ─────────────────────────────────────
// EXPORTS
// ─────────────────────────────────────

module.exports = {
  handleModerationHistory,
  addHistory
};
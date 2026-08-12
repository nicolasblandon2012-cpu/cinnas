const fs = require("fs");
const path = require("path");
const { EmbedBuilder, PermissionsBitField } = require("discord.js");

const PREFIX = process.env.PREFIX || ".";
const DATA_PATH = path.join(__dirname, "data", "jails.json");

// ─────────────────────────────────────
// EMOJIS
// ─────────────────────────────────────

const EMOJIS = {
  jail: "<:8_blade:1536075833792532600>",
  unjail: "<a:02_hrt:1536090671201521758>",
  info: "<a:1h_card:1536099389657976925>",
  error: "<a:1h_x_skull:1536099395919945841>",
  warning: "<a:1h_v_exclamationmark:1536099391503335424>",
  success: "<a:01_iicream:1536090667527184414>",
  cute: "<a:s4_ribbon:1536105740396400641>"
};

const COLOR = 0x2b2d31;
const COLOR_ERROR = 0xed4245;

// ─────────────────────────────────────
// HELPERS
// ─────────────────────────────────────

function actionEmbed(description, color = COLOR) {
  return new EmbedBuilder().setDescription(description).setColor(color);
}

function ensureDataFile() {
  const dir = path.dirname(DATA_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(DATA_PATH)) {
    fs.writeFileSync(DATA_PATH, JSON.stringify({}, null, 2));
  }
}

function readData() {
  ensureDataFile();
  return JSON.parse(fs.readFileSync(DATA_PATH, "utf8"));
}

function writeData(data) {
  ensureDataFile();
  fs.writeFileSync(DATA_PATH, JSON.stringify(data, null, 2));
}

function getGuildData(guildId) {
  const data = readData();
  if (!data[guildId]) {
    data[guildId] = {
      config: { roleId: null, channelId: null, logChannelId: null },
      active: {}
    };
    writeData(data);
  }
  return data;
}

function isStaff(message) {
  return message.member.permissions.has(PermissionsBitField.Flags.ModerateMembers);
}

function isAdmin(message) {
  return message.member.permissions.has(PermissionsBitField.Flags.Administrator);
}

function sendLog(message, guildData, text) {
  const logChannelId = guildData.config.logChannelId;
  if (!logChannelId) return;
  const logChannel = message.guild.channels.cache.get(logChannelId);
  if (!logChannel) return;
  logChannel.send({ embeds: [actionEmbed(text)] }).catch(() => {});
}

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
// SETUP
// ─────────────────────────────────────

async function setup(message) {
  if (!isAdmin(message)) {
    await message.reply({ embeds: [actionEmbed(`${EMOJIS.warning} you need administrator to run this.`, COLOR_ERROR)] });
    return true;
  }

  const guild = message.guild;
  const data = getGuildData(guild.id);
  const guildData = data[guild.id];

  const setupMsg = await message.reply({ embeds: [actionEmbed(`${EMOJIS.info} setting up jails, one sec...`)] });

  try {
    let jailRole = guildData.config.roleId && guild.roles.cache.get(guildData.config.roleId);
    if (!jailRole) {
      jailRole = await guild.roles.create({
        name: "jailed",
        colors: { primaryColor: COLOR },
        permissions: [],
        reason: "jail system setup"
      });
    }

    await Promise.all(
      guild.channels.cache
        .filter(channel => channel.permissionOverwrites)
        .map(channel =>
          channel.permissionOverwrites
            .edit(jailRole, { ViewChannel: false })
            .catch(() => {})
        )
    );

    let jailChannel = guildData.config.channelId && guild.channels.cache.get(guildData.config.channelId);
    if (!jailChannel) {
      jailChannel = await guild.channels.create({
        name: "jail",
        reason: "jail system setup",
        permissionOverwrites: [
          { id: guild.roles.everyone.id, deny: [PermissionsBitField.Flags.ViewChannel] },
          {
            id: jailRole.id,
            allow: [
              PermissionsBitField.Flags.ViewChannel,
              PermissionsBitField.Flags.SendMessages,
              PermissionsBitField.Flags.ReadMessageHistory
            ]
          }
        ]
      });
    }

    let logChannel = guildData.config.logChannelId && guild.channels.cache.get(guildData.config.logChannelId);
    if (!logChannel) {
      logChannel = await guild.channels.create({
        name: "jail-logs",
        reason: "jail system setup",
        permissionOverwrites: [
          { id: guild.roles.everyone.id, deny: [PermissionsBitField.Flags.ViewChannel] },
          { id: jailRole.id, deny: [PermissionsBitField.Flags.ViewChannel] }
        ]
      });
    }

    guildData.config.roleId = jailRole.id;
    guildData.config.channelId = jailChannel.id;
    guildData.config.logChannelId = logChannel.id;
    writeData(data);

    await setupMsg.edit({
      embeds: [actionEmbed(
        `${EMOJIS.success} **successfully set up jails!**\n\n**role:** ${jailRole}\n**jail channel:** ${jailChannel}\n**log channel:** ${logChannel}\n\n${EMOJIS.warning} give your staff role access to ${logChannel} manually — it's hidden from everyone by default.`
      )]
    });
  } catch (err) {
    console.error(err);
    await setupMsg.edit({ embeds: [actionEmbed(`${EMOJIS.error} setup failed — \`${err.code || err.message}\`.`, COLOR_ERROR)] });
  }

  return true;
}

// ─────────────────────────────────────
// SETJAILROLE / SETJAILCHANNEL
// ─────────────────────────────────────

async function setJailRole(message, args) {
  if (!isStaff(message)) return true;

  const role = message.mentions.roles.first() || message.guild.roles.cache.get(args[0]);
  if (!role) {
    await message.reply({ embeds: [actionEmbed(`${EMOJIS.cute} usage: \`${PREFIX}setjailrole <role>\``)] });
    return true;
  }

  const data = getGuildData(message.guild.id);
  data[message.guild.id].config.roleId = role.id;
  writeData(data);

  await message.reply({ embeds: [actionEmbed(`${EMOJIS.success} jail role updated to ${role}.`)] });
  return true;
}

async function setJailChannel(message, args) {
  if (!isStaff(message)) return true;

  const channel = message.mentions.channels.first() || message.guild.channels.cache.get(args[0]);
  if (!channel) {
    await message.reply({ embeds: [actionEmbed(`${EMOJIS.cute} usage: \`${PREFIX}setjailchannel <channel>\``)] });
    return true;
  }

  const data = getGuildData(message.guild.id);
  data[message.guild.id].config.channelId = channel.id;
  writeData(data);

  await message.reply({ embeds: [actionEmbed(`${EMOJIS.success} jail channel set to ${channel}.`)] });
  return true;
}

// ─────────────────────────────────────
// JAIL / UNJAIL
// ─────────────────────────────────────

async function jail(message, args) {
  if (!isStaff(message)) return true;

  const data = getGuildData(message.guild.id);
  const guildData = data[message.guild.id];
  const { roleId, channelId } = guildData.config;

  if (!roleId || !channelId) {
    await message.reply({ embeds: [actionEmbed(`${EMOJIS.warning} jails aren't set up yet — run \`${PREFIX}setup\` first.`, COLOR_ERROR)] });
    return true;
  }

  const target = await findMember(message, args[0]);
  if (!target) {
    await message.reply({ embeds: [actionEmbed(`${EMOJIS.cute} usage: \`${PREFIX}jail <mention | id | username> <reason>\``)] });
    return true;
  }

  const reason = args.slice(1).join(" ") || "no reason provided";

  if (guildData.active[target.id]) {
    await message.reply({ embeds: [actionEmbed(`${EMOJIS.info} ${target} is already behind bars.`, COLOR_ERROR)] });
    return true;
  }

  const jailRole = message.guild.roles.cache.get(roleId);
  if (!jailRole) {
    await message.reply({ embeds: [actionEmbed(`${EMOJIS.error} the configured jail role no longer exists — run \`${PREFIX}setup\` again.`, COLOR_ERROR)] });
    return true;
  }

  const savedRoles = target.roles.cache
    .filter(r => r.id !== message.guild.id)
    .map(r => r.id);

  try {
    await target.roles.set([jailRole.id]);
  } catch (err) {
    console.error("jail role set failed:", err);
    await message.reply({ embeds: [actionEmbed(`${EMOJIS.error} couldn't touch that member's roles — \`${err.code || err.message}\`.`, COLOR_ERROR)] });
    return true;
  }

  guildData.active[target.id] = {
    roles: savedRoles,
    reason,
    moderator: message.author.id,
    timestamp: Date.now()
  };
  writeData(data);

  const jailChannel = message.guild.channels.cache.get(channelId);
  if (jailChannel) {
    jailChannel.send({
      embeds: [actionEmbed(`${EMOJIS.jail} ${target} just got locked up.\n**reason:** ${reason}\n**by:** ${message.author}`)]
    }).catch(() => {});
  }

  sendLog(message, guildData, `${EMOJIS.jail} **${target.user.tag}** (${target.id}) was jailed by **${message.author.tag}**.\n**reason:** ${reason}`);

  await message.reply({ embeds: [actionEmbed(`${EMOJIS.jail} ${target} has been jailed.\n**reason:** ${reason}`)] });
  return true;
}

async function unjail(message, args) {
  if (!isStaff(message)) return true;

  const data = getGuildData(message.guild.id);
  const guildData = data[message.guild.id];

  const target = await findMember(message, args[0]);
  if (!target) {
    await message.reply({ embeds: [actionEmbed(`${EMOJIS.cute} usage: \`${PREFIX}unjail <mention | id | username>\``)] });
    return true;
  }

  const record = guildData.active[target.id];
  if (!record) {
    await message.reply({ embeds: [actionEmbed(`${EMOJIS.info} ${target} isn't jailed.`, COLOR_ERROR)] });
    return true;
  }

  try {
    const validRoles = record.roles.filter(id => message.guild.roles.cache.has(id));
    await target.roles.set(validRoles);
  } catch (err) {
    console.error("unjail role set failed:", err);
    await message.reply({ embeds: [actionEmbed(`${EMOJIS.error} couldn't restore that member's roles — \`${err.code || err.message}\`.`, COLOR_ERROR)] });
    return true;
  }

  delete guildData.active[target.id];
  writeData(data);

  sendLog(message, guildData, `${EMOJIS.unjail} **${target.user.tag}** (${target.id}) was released by **${message.author.tag}**.`);

  await message.reply({ embeds: [actionEmbed(`${EMOJIS.unjail} ${target} has been let out of jail.`)] });
  return true;
}

// ─────────────────────────────────────
// JAILSTATUS / JAILS
// ─────────────────────────────────────

async function jailStatus(message, args) {
  const data = getGuildData(message.guild.id);
  const guildData = data[message.guild.id];

  const target = args[0] ? await findMember(message, args[0]) : message.member;
  if (!target) {
    await message.reply({ embeds: [actionEmbed(`${EMOJIS.cute} usage: \`${PREFIX}jailstatus <mention | id | username>\``)] });
    return true;
  }

  const record = guildData.active[target.id];
  if (!record) {
    await message.reply({ embeds: [actionEmbed(`${EMOJIS.info} ${target} is not currently jailed.`)] });
    return true;
  }

  await message.reply({
    embeds: [actionEmbed(
      `${EMOJIS.jail} ${target} is currently jailed.\n**reason:** ${record.reason}\n**moderator:** <@${record.moderator}>\n**jailed:** <t:${Math.floor(record.timestamp / 1000)}:R>`
    )]
  });
  return true;
}

async function jailsList(message) {
  const data = getGuildData(message.guild.id);
  const guildData = data[message.guild.id];
  const entries = Object.entries(guildData.active);

  if (entries.length === 0) {
    await message.reply({ embeds: [actionEmbed(`${EMOJIS.success} the jail is empty right now.`)] });
    return true;
  }

  const list = entries.map(([userId, record]) => `<@${userId}> — ${record.reason}`).join("\n");

  await message.reply({ embeds: [actionEmbed(`${EMOJIS.jail} **jailed members:**\n${list}`)] });
  return true;
}

// ─────────────────────────────────────
// ROUTER
// ─────────────────────────────────────

async function handleJails(message) {
  if (message.author.bot) return false;
  if (!message.guild) return false;
  if (!message.content.startsWith(PREFIX)) return false;

  const args = message.content.slice(PREFIX.length).trim().split(/\s+/);
  const command = args.shift()?.toLowerCase();

  switch (command) {
    case "setup":
      return setup(message);

    case "setjailrole":
      return setJailRole(message, args);

    case "setjailchannel":
      return setJailChannel(message, args);

    case "jail":
      return jail(message, args);

    case "unjail":
      return unjail(message, args);

    case "jailstatus":
      return jailStatus(message, args);

    case "jails":
      return jailsList(message);

    default:
      return false;
  }
}

module.exports = {
  handleJails
};
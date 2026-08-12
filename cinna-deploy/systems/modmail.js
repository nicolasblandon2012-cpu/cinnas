const {
  ChannelType,
  PermissionFlagsBits,
  EmbedBuilder
} = require("discord.js");

const fs = require("fs");
const path = require("path");

const GUILD_ID = "1532670238011822210"
const CATEGORY_ID = "1536367984921026572";
const STAFF_ROLE_ID = "1532696712257470595";

const PREFIX = process.env.PREFIX || ".";

const REACTION_EMOJI =
  "<a:enticeblackhearts:1536105728476053594>";

const WAITING_EMOJI =
  "<a:s4_ribbon:1536105740396400641>";


// ─────────────────────────────────────
// STORAGE
// ─────────────────────────────────────

const dataPath = path.join(__dirname, "data");

if (!fs.existsSync(dataPath)) {
  fs.mkdirSync(dataPath, {
    recursive: true
  });
}

const blacklistPath =
  path.join(dataPath, "blacklist.json");

const statsPath =
  path.join(dataPath, "stats.json");

const transcriptsPath =
  path.join(dataPath, "transcripts");

if (!fs.existsSync(transcriptsPath)) {
  fs.mkdirSync(transcriptsPath, {
    recursive: true
  });
}


// ─────────────────────────────────────
// JSON HELPERS
// ─────────────────────────────────────

function loadJSON(file, fallback) {
  try {
    if (!fs.existsSync(file)) {
      fs.writeFileSync(
        file,
        JSON.stringify(fallback, null, 2)
      );

      return fallback;
    }

    return JSON.parse(
      fs.readFileSync(file, "utf8")
    );
  } catch {
    return fallback;
  }
}


function saveJSON(file, data) {
  fs.writeFileSync(
    file,
    JSON.stringify(data, null, 2)
  );
}


let blacklist =
  loadJSON(blacklistPath, []);

let stats =
  loadJSON(statsPath, {
    opened: 0,
    closed: 0,
    messages: 0,
    staffMessages: 0,
    staff: {}
  });


// ─────────────────────────────────────
// TICKET STATE
// ─────────────────────────────────────

const lockedTickets = new Set();
const priorityTickets = new Set();

const claimedTickets = new Map();
const ticketNotes = new Map();
const reminders = new Map();


// ─────────────────────────────────────
// HELPERS
// ─────────────────────────────────────

function isBlacklisted(userId) {
  return blacklist.includes(userId);
}


function hasModMailAccess(member) {
  if (!member) return false;

  if (member.id === member.guild.ownerId) {
    return true;
  }

  if (
    member.permissions.has(
      PermissionFlagsBits.Administrator
    )
  ) {
    return true;
  }

  if (
    member.roles.cache.has(
      STAFF_ROLE_ID
    )
  ) {
    return true;
  }

  return false;
}


function getTicketUserId(channel) {
  if (!channel.topic) {
    return null;
  }

  if (!channel.topic.startsWith("modmail:")) {
    return null;
  }

  return channel.topic.slice(8);
}


function findTicketByUser(guild, userId) {
  return guild.channels.cache.find(
    channel =>
      channel.type === ChannelType.GuildText &&
      channel.parentId === CATEGORY_ID &&
      channel.topic === `modmail:${userId}`
  );
}


function getStaffOverwrites(guild) {
  const overwrites = [
    {
      id: guild.roles.everyone.id,
      deny: [
        PermissionFlagsBits.ViewChannel
      ]
    },

    {
      id: STAFF_ROLE_ID,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory
      ]
    }
  ];

  const adminRoles =
    guild.roles.cache.filter(
      role =>
        role.id !== guild.id &&
        role.permissions.has(
          PermissionFlagsBits.Administrator
        )
    );

  for (const role of adminRoles.values()) {
    if (
      overwrites.some(
        overwrite =>
          overwrite.id === role.id
      )
    ) {
      continue;
    }

    overwrites.push({
      id: role.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory
      ]
    });
  }

  return overwrites;
}


function updateStaffStats(staffId) {
  if (!stats.staff[staffId]) {
    stats.staff[staffId] = {
      messages: 0,
      claimed: 0,
      closed: 0
    };
  }

  saveJSON(statsPath, stats);
}


function parseTime(input) {
  const match =
    input.match(
      /^(\d+)\s*(s|m|h|d)$/i
    );

  if (!match) {
    return null;
  }

  const amount =
    Number(match[1]);

  const unit =
    match[2].toLowerCase();

  const multipliers = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000
  };

  return amount * multipliers[unit];
}


// ─────────────────────────────────────
// TRANSCRIPT
// ─────────────────────────────────────

async function createTranscript(channel) {
  const messages =
    await channel.messages.fetch({
      limit: 100
    });

  const ordered =
    [...messages.values()]
      .sort(
        (a, b) =>
          a.createdTimestamp -
          b.createdTimestamp
      );

  const lines = [];

  lines.push(
    "MODMAIL TRANSCRIPT"
  );

  lines.push(
    `Channel: ${channel.name}`
  );

  lines.push(
    `Created: ${new Date().toISOString()}`
  );

  lines.push(
    "────────────────────────"
  );

  for (const message of ordered) {
    const timestamp =
      new Date(
        message.createdTimestamp
      ).toISOString();

    const author =
      `${message.author.tag} (${message.author.id})`;

    const content =
      message.content ||
      "[embed / attachment / no text]";

    lines.push(
      `[${timestamp}] ${author}: ${content}`
    );

    if (message.embeds.length) {
      for (
        const embed
        of message.embeds
      ) {
        if (embed.description) {
          lines.push(
            `  EMBED: ${embed.description}`
          );
        }
      }
    }
  }

  const filename =
    `${channel.name}-${Date.now()}.txt`;

  const file =
    path.join(
      transcriptsPath,
      filename
    );

  fs.writeFileSync(
    file,
    lines.join("\n")
  );

  return file;
}


// ─────────────────────────────────────
// MEMBER → MODMAIL
// ─────────────────────────────────────

async function handleDM(message) {
  if (message.author.bot) return;

  if (
    isBlacklisted(
      message.author.id
    )
  ) {
    return;
  }

  const guild =
    message.client.guilds.cache.get(
      GUILD_ID
    );

  if (!guild) {
    console.error(
      "ModMail guild not found."
    );

    return;
  }

  let channel =
    findTicketByUser(
      guild,
      message.author.id
    );

  let isNew = false;

  if (
    lockedTickets.has(
      message.author.id
    ) &&
    channel
  ) {
    return;
  }


  // ─────────────────────────────────
  // CREATE TICKET
  // ─────────────────────────────────

  if (!channel) {
    isNew = true;

    const safeUsername =
      message.author.username
        .toLowerCase()
        .replace(
          /[^a-z0-9-]/g,
          ""
        )
        .slice(0, 20) ||
      "user";

    channel =
      await guild.channels.create({
        name:
          `mm-${safeUsername}`,

        type:
          ChannelType.GuildText,

        parent:
          CATEGORY_ID,

        topic:
          `modmail:${message.author.id}`,

        permissionOverwrites:
          getStaffOverwrites(guild)
      });

    stats.opened++;

    saveJSON(
      statsPath,
      stats
    );

    const openEmbed =
      new EmbedBuilder()
        .setDescription(
          `${message.author} has opened a ticket <a:1h_card:1536099389657976925>\n\n` +
          `<:1h_z_0:1536099399652999279> dont ghost the ticket.\n` +
          `<:1h_z_1:1536099402895073443> any questions ping hmod+\n` +
          `<:1h_z_2:1536099405004939407> member ghost ticket = bot warn\n` +
          `<:1h_z_3:1536099408184352868> if the member doesnt answer within 10h close.\n\n` +
          `-# > run \`.close\` to close ticket and delete it.`
        );

    await channel.send({
      content:
        `<@&${STAFF_ROLE_ID}>`,

      embeds: [
        openEmbed
      ]
    });
  }


  // ─────────────────────────────────
  // MEMBER EMBED
  // ─────────────────────────────────

  const memberEmbed =
    new EmbedBuilder()
      .setAuthor({
        name:
          message.author.tag,

        iconURL:
          message.author.displayAvatarURL()
      })
      .setDescription(
        message.content ||
        "*No text content*"
      );

  await channel.send({
    embeds: [
      memberEmbed
    ]
  });

  stats.messages++;

  saveJSON(
    statsPath,
    stats
  );


  // Reaction ONLY to member DM

  await message
    .react(
      REACTION_EMOJI
    )
    .catch(() => {});


  // ─────────────────────────────────
  // FIRST MESSAGE RESPONSE
  // ─────────────────────────────────

  if (isNew) {
    const waitingEmbed =
      new EmbedBuilder()
        .setDescription(
          `${WAITING_EMOJI}  hey **sweetie!** please wait for **staff**, they will be **assisting** you soon.`
        );

    await message.reply({
      embeds: [
        waitingEmbed
      ]
    });
  }
}


// ─────────────────────────────────────
// STAFF HANDLER
// ─────────────────────────────────────

async function handleStaffMessage(message) {
  if (message.author.bot) {
    return;
  }

  if (
    message.channel.parentId !==
    CATEGORY_ID
  ) {
    return;
  }

  const ticketUserId =
    getTicketUserId(
      message.channel
    );

  if (!ticketUserId) {
    return;
  }

  if (
    !hasModMailAccess(
      message.member
    )
  ) {
    return;
  }


  // ─────────────────────────────────
  // CLAIM
  // ─────────────────────────────────

  if (
    message.content ===
    `${PREFIX}claim`
  ) {
    claimedTickets.set(
      message.channel.id,
      message.author.id
    );

    updateStaffStats(
      message.author.id
    );

    stats.staff[
      message.author.id
    ].claimed++;

    saveJSON(
      statsPath,
      stats
    );

    const embed =
      new EmbedBuilder()
        .setDescription(
          `<a:01_wand:1536090669607817229> succesfully claimed the ticket by ${message.author}`
        );

    await message.channel.send({
      embeds: [embed]
    });

    return;
  }


  // ─────────────────────────────────
  // UNCLAIM
  // ─────────────────────────────────

  if (
    message.content ===
    `${PREFIX}unclaim`
  ) {
    claimedTickets.delete(
      message.channel.id
    );

    const embed =
      new EmbedBuilder()
        .setDescription(
          `<a:01_wand:1536090669607817229> successfully unclaimed this ticket.`
        );

    await message.channel.send({
      embeds: [embed]
    });

    return;
  }


  // ─────────────────────────────────
  // TRANSCRIPT
  // ─────────────────────────────────

  if (
    message.content ===
    `${PREFIX}transcript`
  ) {
    try {
      const file =
        await createTranscript(
          message.channel
        );

      const embed =
        new EmbedBuilder()
          .setDescription(
            `<a:10_sparkle:1536075826443980820> transcript created successfully.`
          );

      await message.channel.send({
        embeds: [embed],
        files: [file]
      });

    } catch (error) {
      console.error(error);

      const embed =
        new EmbedBuilder()
          .setDescription(
            "Unable to create the transcript."
          );

      await message.reply({
        embeds: [embed]
      });
    }

    return;
  }


  // ─────────────────────────────────
  // NOTE
  // ─────────────────────────────────

  if (
    message.content.startsWith(
      `${PREFIX}note`
    )
  ) {
    const content =
      message.content
        .slice(
          `${PREFIX}note`.length
        )
        .trim();

    if (!content) {
      return;
    }

    if (
      !ticketNotes.has(
        message.channel.id
      )
    ) {
      ticketNotes.set(
        message.channel.id,
        []
      );
    }

    ticketNotes
      .get(message.channel.id)
      .push({
        author:
          message.author.id,

        content,

        createdAt:
          Date.now()
      });

    const embed =
      new EmbedBuilder()
        .setDescription(
          `<a:black_parasol:1536075918697562133> note added by ${message.author}\n\n${content}`
        );

    await message.channel.send({
      embeds: [embed]
    });

    return;
  }


  // ─────────────────────────────────
  // NOTES
  // ─────────────────────────────────

  if (
    message.content ===
    `${PREFIX}notes`
  ) {
    const notes =
      ticketNotes.get(
        message.channel.id
      ) || [];

    if (!notes.length) {
      const embed =
        new EmbedBuilder()
          .setDescription(
            `<a:1h_v_exclamationmark:1536099391503335424> this ticket has no notes.`
          );

      await message.channel.send({
        embeds: [embed]
      });

      return;
    }

    const formatted =
      notes
        .map(
          note =>
            `• <@${note.author}> — ${note.content}`
        )
        .join("\n\n");

    const embed =
      new EmbedBuilder()
        .setDescription(
          `<a:1h_v_exclamationmark:1536099391503335424> ticket notes :\n\n${formatted}`
        );

    await message.channel.send({
      embeds: [embed]
    });

    return;
  }


  // ─────────────────────────────────
  // REMIND
  // ─────────────────────────────────

  if (
    message.content.startsWith(
      `${PREFIX}remind`
    )
  ) {
    const value =
      message.content
        .slice(
          `${PREFIX}remind`.length
        )
        .trim();

    const duration =
      parseTime(value);

    if (!duration) {
      const embed =
        new EmbedBuilder()
          .setDescription(
            `Usage: \`${PREFIX}remind 10m\``
          );

      await message.reply({
        embeds: [embed]
      });

      return;
    }

    if (
      reminders.has(
        message.channel.id
      )
    ) {
      clearTimeout(
        reminders.get(
          message.channel.id
        )
      );
    }

    const timer =
      setTimeout(
        async () => {
          const embed =
            new EmbedBuilder()
              .setDescription(
                `<a:1h_v_exclamationmark:1536099391503335424> reminder: this ticket needs attention.`
              );

          await message.channel
            .send({
              embeds: [embed]
            })
            .catch(() => {});

          reminders.delete(
            message.channel.id
          );
        },
        duration
      );

    reminders.set(
      message.channel.id,
      timer
    );

    const embed =
      new EmbedBuilder()
        .setDescription(
          `<a:s4_ribbon:1536105740396400641> reminder set for **${value}**.`
        );

    await message.channel.send({
      embeds: [embed]
    });

    return;
  }


  // ─────────────────────────────────
  // SLOWMODE
  // ─────────────────────────────────

  if (
    message.content.startsWith(
      `${PREFIX}slowmode`
    )
  ) {
    const value =
      message.content
        .slice(
          `${PREFIX}slowmode`.length
        )
        .trim();

    if (
      value.toLowerCase() ===
      "off"
    ) {
      await message.channel
        .setRateLimitPerUser(0);

      const embed =
        new EmbedBuilder()
          .setDescription(
            `<a:000:1536075531114643606> slowmode disabled.`
          );

      await message.channel.send({
        embeds: [embed]
      });

      return;
    }

    const duration =
      parseTime(value);

    if (!duration) {
      const embed =
        new EmbedBuilder()
          .setDescription(
            `Usage: \`${PREFIX}slowmode 10s\` or \`${PREFIX}slowmode off\``
          );

      await message.reply({
        embeds: [embed]
      });

      return;
    }

    const seconds =
      Math.min(
        Math.floor(
          duration / 1000
        ),
        21600
      );

    await message.channel
      .setRateLimitPerUser(
        seconds
      );

    const embed =
      new EmbedBuilder()
        .setDescription(
          `<a:1h_v_exclamationmark:1536099391503335424> slowmode set to **${value}**.`
        );

    await message.channel.send({
      embeds: [embed]
    });

    return;
  }


  // ─────────────────────────────────
  // STATS
  // ─────────────────────────────────

  if (
    message.content ===
    `${PREFIX}stats`
  ) {
    const active =
      message.guild.channels.cache.filter(
        channel =>
          channel.type ===
            ChannelType.GuildText &&
          channel.parentId ===
            CATEGORY_ID
      ).size;

    const embed =
      new EmbedBuilder()
        .setDescription(
          `<a:s4_ribbon:1536105740396400641> **modmail statistics**\n\n` +
          `tickets opened : **${stats.opened}**\n` +
          `tickets closed : **${stats.closed}**\n` +
          `active tickets : **${active}**\n` +
          `member messages : **${stats.messages}**\n` +
          `staff messages : **${stats.staffMessages}**`
        );

    await message.channel.send({
      embeds: [embed]
    });

    return;
  }


  // ─────────────────────────────────
  // STAFFSTATS
  // ─────────────────────────────────

  if (
    message.content ===
    `${PREFIX}staffstats`
  ) {
    const entries =
      Object.entries(
        stats.staff
      );

    if (!entries.length) {
      const embed =
        new EmbedBuilder()
          .setDescription(
            "No staff statistics available."
          );

      await message.channel.send({
        embeds: [embed]
      });

      return;
    }

    const formatted =
      entries
        .sort(
          (a, b) =>
            b[1].claimed -
            a[1].claimed
        )
        .slice(0, 10)
        .map(
          ([id, data], index) =>
            `**${index + 1}.** <@${id}> — ${data.claimed} claimed`
        )
        .join("\n");

    const embed =
      new EmbedBuilder()
        .setDescription(
          `<a:01_wand:1536090669607817229> **staff statistics**\n\n${formatted}`
        );

    await message.channel.send({
      embeds: [embed]
    });

    return;
  }


  // ─────────────────────────────────
  // LOCK
  // ─────────────────────────────────

  if (
    message.content ===
    `${PREFIX}lock`
  ) {
    lockedTickets.add(
      ticketUserId
    );

    const embed =
      new EmbedBuilder()
        .setDescription(
          `<a:1h_v_exclamationmark:1536099391503335424> succesfully locked : ${message.channel.name}`
        );

    await message.channel.send({
      embeds: [embed]
    });

    return;
  }


  // ─────────────────────────────────
  // UNLOCK
  // ─────────────────────────────────

  if (
    message.content ===
    `${PREFIX}unlock`
  ) {
    lockedTickets.delete(
      ticketUserId
    );

    const embed =
      new EmbedBuilder()
        .setDescription(
          `<a:000:1536075531114643606> succesfully unlocked : ${message.channel.name}`
        );

    await message.channel.send({
      embeds: [embed]
    });

    return;
  }


  // ─────────────────────────────────
  // PRIORITY
  // ─────────────────────────────────

  if (
    message.content ===
    `${PREFIX}priority`
  ) {
    priorityTickets.add(
      message.channel.id
    );

    const embed =
      new EmbedBuilder()
        .setDescription(
          `<a:s4_ribbon:1536105740396400641> ${message.channel.name} has been marked as **priority**.`
        );

    await message.channel.send({
      embeds: [embed]
    });

    return;
  }


  // ─────────────────────────────────
  // UNPRIORITY
  // ─────────────────────────────────

  if (
    message.content ===
    `${PREFIX}unpriority`
  ) {
    priorityTickets.delete(
      message.channel.id
    );

    const embed =
      new EmbedBuilder()
        .setDescription(
          `<a:enticeblackhearts:1536105728476053594> ${message.channel.name} is no longer **priority**.`
        );

    await message.channel.send({
      embeds: [embed]
    });

    return;
  }


  // ─────────────────────────────────
  // ADD
  // ─────────────────────────────────

  if (
    message.content.startsWith(
      `${PREFIX}add`
    )
  ) {
    const member =
      message.mentions.members.first();

    if (!member) {
      return;
    }

    await message.channel
      .permissionOverwrites
      .edit(
        member.id,
        {
          ViewChannel: true,
          SendMessages: true,
          ReadMessageHistory: true
        }
      );

    const embed =
      new EmbedBuilder()
        .setDescription(
          `<a:black_parasol:1536075918697562133> added user : ${member}, now this user can see this ticket.`
        );

    await message.channel.send({
      embeds: [embed]
    });

    return;
  }


  // ─────────────────────────────────
  // REMOVE
  // ─────────────────────────────────

  if (
    message.content.startsWith(
      `${PREFIX}remove`
    )
  ) {
    const member =
      message.mentions.members.first();

    if (!member) {
      return;
    }

    await message.channel
      .permissionOverwrites
      .delete(
        member.id
      )
      .catch(() => {});

    const embed =
      new EmbedBuilder()
        .setDescription(
          `<:8_blade:1536075833792532600> removed user ${member}, this user can no longer see this ticket.`
        );

    await message.channel.send({
      embeds: [embed]
    });

    return;
  }


  // ─────────────────────────────────
  // USER
  // ─────────────────────────────────

  if (
    message.content ===
    `${PREFIX}user`
  ) {
    const user =
      await message.client.users
        .fetch(ticketUserId)
        .catch(() => null);

    if (!user) {
      return;
    }

    const created =
      `<t:${Math.floor(
        user.createdTimestamp / 1000
      )}:F>`;

    const embed =
      new EmbedBuilder()
        .setDescription(
          `<a:1h_v_exclamationmark:1536099391503335424> ${user} information :\n\n` +
          `id : ${user.id}\n` +
          `joined : ${created}`
        );

    await message.channel.send({
      embeds: [embed]
    });

    return;
  }


  // ─────────────────────────────────
  // BLACKLIST
  // ─────────────────────────────────

  if (
    message.content.startsWith(
      `${PREFIX}blacklist`
    )
  ) {
    const user =
      message.mentions.users.first();

    if (!user) {
      return;
    }

    if (
      !blacklist.includes(
        user.id
      )
    ) {
      blacklist.push(
        user.id
      );
    }

    saveJSON(
      blacklistPath,
      blacklist
    );

    const embed =
      new EmbedBuilder()
        .setDescription(
          `<a:blackheart:1535287455828414494> ${user} has been blacklisted from ModMail.`
        );

    await message.channel.send({
      embeds: [embed]
    });

    return;
  }


  // ─────────────────────────────────
  // UNBLACKLIST
  // ─────────────────────────────────

  if (
    message.content.startsWith(
      `${PREFIX}unblacklist`
    )
  ) {
    const user =
      message.mentions.users.first();

    if (!user) {
      return;
    }

    blacklist =
      blacklist.filter(
        id => id !== user.id
      );

    saveJSON(
      blacklistPath,
      blacklist
    );

    const embed =
      new EmbedBuilder()
        .setDescription(
          `<a:000:1536075531114643606> ${user} has been removed from the ModMail blacklist.`
        );

    await message.channel.send({
      embeds: [embed]
    });

    return;
  }


  // ─────────────────────────────────
  // RENAME
  // ─────────────────────────────────

  if (
    message.content.startsWith(
      `${PREFIX}rename`
    )
  ) {
    const newName =
      message.content
        .slice(
          `${PREFIX}rename`.length
        )
        .trim();

    if (!newName) {
      return;
    }

    const safeName =
      newName
        .toLowerCase()
        .replace(
          /[^a-z0-9-_]/g,
          "-"
        )
        .slice(0, 90);

    await message.channel.setName(
      safeName
    );

    const embed =
      new EmbedBuilder()
        .setDescription(
          `<:0335_cat:1536075558570426408> ticket renamed to : ${message.channel.name}`
        );

    await message.channel.send({
      embeds: [embed]
    });

    return;
  }


  // ─────────────────────────────────
  // MOVE
  // ─────────────────────────────────

  if (
    message.content.startsWith(
      `${PREFIX}move`
    )
  ) {
    const name =
      message.content
        .slice(
          `${PREFIX}move`.length
        )
        .trim();

    if (!name) {
      return;
    }

    const category =
      message.guild.channels.cache.find(
        channel =>
          channel.type ===
            ChannelType.GuildCategory &&
          channel.name.toLowerCase() ===
            name.toLowerCase()
      );

    if (!category) {
      return;
    }

    await message.channel.setParent(
      category.id,
      {
        lockPermissions: false
      }
    );

    const embed =
      new EmbedBuilder()
        .setDescription(
          `<a:black_parasol:1536075918697562133> ticket moved to **${category.name}**.`
        );

    await message.channel.send({
      embeds: [embed]
    });

    return;
  }


  // ─────────────────────────────────
  // SEND
  // ─────────────────────────────────

  if (
    message.content.startsWith(
      `${PREFIX}send`
    )
  ) {
    const content =
      message.content
        .slice(
          `${PREFIX}send`.length
        )
        .trim();

    if (!content) {
      return;
    }

    const user =
      await message.client.users
        .fetch(ticketUserId)
        .catch(() => null);

    if (!user) {
      return;
    }

    const staffEmbed =
      new EmbedBuilder()
        .setAuthor({
          name:
            message.author.tag,

          iconURL:
            message.author.displayAvatarURL()
        })
        .setDescription(
          content
        );

    try {
      await user.send({
        embeds: [
          staffEmbed
        ]
      });

      stats.staffMessages++;

      updateStaffStats(
        message.author.id
      );

      stats.staff[
        message.author.id
      ].messages++;

      saveJSON(
        statsPath,
        stats
      );

      const sentEmbed =
        new EmbedBuilder()
          .setDescription(
            "<a:1h_v_exclamationmark:1536099391503335424> message **sent!** please wait for the **member** to answer."
          );

      await message.reply({
        embeds: [
          sentEmbed
        ]
      });

    } catch {
      const embed =
        new EmbedBuilder()
          .setDescription(
            "Unable to send the message to the user."
          );

      await message.reply({
        embeds: [embed]
      });
    }

    return;
  }


  // ─────────────────────────────────
  // CLOSE
  // ─────────────────────────────────

  if (
    message.content.startsWith(
      `${PREFIX}close`
    )
  ) {
    const reason =
      message.content
        .slice(
          `${PREFIX}close`.length
        )
        .trim() ||
      "No reason provided";


    await createTranscript(
      message.channel
    ).catch(() => {});


    const closeEmbed =
      new EmbedBuilder()
        .setDescription(
          `<a:01_wand:1536090668579954739> **ticket** closed.\n\n` +
          `reason : ${reason} <:002_s:1536075838536290334>`
        );


    const deletingEmbed =
      new EmbedBuilder()
        .setDescription(
          "<a:10_sparkle:1536075826443980820> this ticket will be closed in a few seconds."
        );


    await message.channel.send({
      embeds: [
        closeEmbed,
        deletingEmbed
      ]
    });


    const user =
      await message.client.users
        .fetch(ticketUserId)
        .catch(() => null);


    if (user) {
      const userCloseEmbed =
        new EmbedBuilder()
          .setDescription(
            `your **ticket** has been **closed**. <a:000:1536075531114643606>\n\n` +
            `<:1h_z_0:1536099399652999279> ${reason}\n\n` +
            `<:1h_z_1:1536099402895073443> send a message to open the ticket !\n\n` +
            `<a:blackheart:1535287455828414494> closed by : ${message.author}\n\n` +
            `-# > thanks for contacting staff.`
          );


      await user.send({
        embeds: [
          userCloseEmbed
        ]
      }).catch(() => {});
    }


    stats.closed++;


    updateStaffStats(
      message.author.id
    );


    stats.staff[
      message.author.id
    ].closed++;


    saveJSON(
      statsPath,
      stats
    );


    if (
      reminders.has(
        message.channel.id
      )
    ) {
      clearTimeout(
        reminders.get(
          message.channel.id
        )
      );

      reminders.delete(
        message.channel.id
      );
    }


    setTimeout(
      async () => {
        await message.channel
          .delete(
            "ModMail ticket closed"
          )
          .catch(() => {});
      },
      4000
    );


    return;
  }
}


// ─────────────────────────────────────
// EXPORTS
// ─────────────────────────────────────

module.exports = {
  handleDM,
  handleStaffMessage
};